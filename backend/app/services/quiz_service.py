"""Business logic for quizzes, attempts, analytics, leaderboard, and CSV reports."""

import csv
import io
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
from supabase import Client

from app.services.scoring_service import (
    build_question_snapshot,
    build_review_items,
    compute_timing,
    evaluate_attempt,
    parse_iso_datetime,
    sanitize_questions_for_student,
)


def _fetch_quiz_questions(db: Client, quiz_id: str) -> List[Dict[str, Any]]:
    """Load ordered quiz_questions joined with question rows."""
    qq_res = (
        db.table("quiz_questions")
        .select("id, quiz_id, question_id, marks, question_order")
        .eq("quiz_id", quiz_id)
        .order("question_order")
        .execute()
    )
    mappings = qq_res.data or []
    if not mappings:
        return []

    q_ids = [str(m["question_id"]) for m in mappings]
    q_res = db.table("questions").select("*").in_("id", q_ids).execute()
    q_map = {str(q["id"]): q for q in (q_res.data or [])}

    joined: List[Dict[str, Any]] = []
    for m in mappings:
        q = q_map.get(str(m["question_id"]))
        if q:
            joined.append({**m, "question": q})
    return joined


def start_or_resume_attempt(db: Client, student_id: str, quiz_id: str) -> Dict[str, Any]:
    """Create a new quiz attempt (or resume an unexpired in-progress attempt)."""
    quiz_res = db.table("quizzes").select("*").eq("id", quiz_id).limit(1).execute()
    quizzes = quiz_res.data or []
    if not quizzes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    quiz = quizzes[0]
    if not quiz.get("is_published"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This quiz is not published yet.",
        )

    # Resume existing in-progress attempt if not expired
    existing_res = (
        db.table("attempts")
        .select("*")
        .eq("student_id", student_id)
        .eq("quiz_id", quiz_id)
        .eq("status", "in_progress")
        .order("started_at", desc=True)
        .limit(1)
        .execute()
    )
    existing = existing_res.data or []
    if existing:
        attempt = existing[0]
        _, remaining, expired_beyond_grace = compute_timing(
            attempt["started_at"], int(quiz["duration_minutes"])
        )
        if expired_beyond_grace or remaining == 0:
            # Auto-finalize expired attempt before starting a new one
            finalize_attempt(db, str(attempt["id"]), student_id, timed_out=True)
        else:
            return get_attempt_state(db, str(attempt["id"]), student_id)

    # Load assigned questions; fall back to subject questions if quiz has no explicit mapping yet
    quiz_questions = _fetch_quiz_questions(db, quiz_id)
    if not quiz_questions:
        fallback_q = (
            db.table("questions")
            .select("*")
            .eq("subject", quiz["subject"])
            .limit(int(quiz.get("question_count") or 5))
            .execute()
        )
        raw_qs = fallback_q.data or []
        if not raw_qs:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This quiz has no questions available yet. Please ask an administrator to add questions.",
            )
        quiz_questions = [
            {"question_id": q["id"], "marks": 1, "question_order": idx + 1, "question": q}
            for idx, q in enumerate(raw_qs)
        ]

    # Limit to configured question_count if fewer or equal
    target_count = int(quiz.get("question_count") or len(quiz_questions))
    snapshot = build_question_snapshot(
        quiz_questions=quiz_questions,
        shuffle_questions=bool(quiz.get("shuffle_questions", True)),
        shuffle_options=bool(quiz.get("shuffle_options", True)),
    )[:target_count]

    total_marks = sum(int(item.get("marks") or 1) for item in snapshot)
    insert_res = (
        db.table("attempts")
        .insert(
            {
                "student_id": student_id,
                "quiz_id": quiz_id,
                "total_marks": total_marks,
                "status": "in_progress",
                "question_snapshot": snapshot,
            }
        )
        .execute()
    )
    created = (insert_res.data or [None])[0]
    if not created:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to start quiz attempt.",
        )

    return get_attempt_state(db, str(created["id"]), student_id)


def get_attempt_state(db: Client, attempt_id: str, student_id: str) -> Dict[str, Any]:
    """Return current attempt questions (sanitized) and remaining timer."""
    attempt_res = db.table("attempts").select("*").eq("id", attempt_id).limit(1).execute()
    attempts = attempt_res.data or []
    if not attempts:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attempt not found.")
    attempt = attempts[0]

    if str(attempt["student_id"]) != student_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    quiz_res = db.table("quizzes").select("*").eq("id", attempt["quiz_id"]).limit(1).execute()
    quiz = (quiz_res.data or [None])[0]
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    expires_at, remaining, _ = compute_timing(
        attempt["started_at"], int(quiz["duration_minutes"])
    )

    snapshot = attempt.get("question_snapshot") or []
    q_ids = [str(item["question_id"]) for item in snapshot]
    q_res = db.table("questions").select("*").in_("id", q_ids).execute() if q_ids else None
    q_map = {str(q["id"]): q for q in ((q_res.data if q_res else None) or [])}

    ans_res = db.table("answers").select("question_id, selected_answer").eq("attempt_id", attempt_id).execute()
    saved_map = {
        str(row["question_id"]): row["selected_answer"]
        for row in (ans_res.data or [])
        if row.get("selected_answer")
    }

    return {
        "attempt_id": str(attempt["id"]),
        "quiz_id": str(quiz["id"]),
        "quiz_title": quiz["title"],
        "quiz_description": quiz.get("description") or "",
        "subject": quiz["subject"],
        "difficulty": quiz["difficulty"],
        "duration_minutes": int(quiz["duration_minutes"]),
        "total_marks": int(attempt.get("total_marks") or quiz["total_marks"]),
        "status": attempt["status"],
        "started_at": attempt["started_at"],
        "expires_at": expires_at,
        "remaining_seconds": remaining,
        "questions": sanitize_questions_for_student(snapshot, q_map, saved_map),
    }


def save_student_answer(
    db: Client,
    attempt_id: str,
    student_id: str,
    question_id: str,
    selected_answer: str,
) -> Dict[str, Any]:
    """Persist or update a single answer during an active attempt."""
    attempt_res = db.table("attempts").select("*").eq("id", attempt_id).limit(1).execute()
    attempts = attempt_res.data or []
    if not attempts:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attempt not found.")
    attempt = attempts[0]

    if str(attempt["student_id"]) != student_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    if attempt["status"] != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot modify answers after the attempt has been submitted.",
        )

    snapshot = attempt.get("question_snapshot") or []
    allowed_qids = {str(item["question_id"]) for item in snapshot}
    if question_id not in allowed_qids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question does not belong to this attempt.",
        )

    db.table("answers").upsert(
        {
            "attempt_id": attempt_id,
            "question_id": question_id,
            "selected_answer": selected_answer,
            "answered_at": datetime.now(timezone.utc).isoformat(),
        },
        on_conflict="attempt_id,question_id",
    ).execute()

    return {"saved": True, "question_id": question_id, "selected_answer": selected_answer}


def finalize_attempt(
    db: Client,
    attempt_id: str,
    student_id: str,
    extra_answers: Optional[Dict[str, str]] = None,
    timed_out: bool = False,
) -> Dict[str, Any]:
    """Evaluate and lock an attempt on the server, preventing duplicate submissions."""
    attempt_res = db.table("attempts").select("*").eq("id", attempt_id).limit(1).execute()
    attempts = attempt_res.data or []
    if not attempts:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attempt not found.")
    attempt = attempts[0]

    if str(attempt["student_id"]) != student_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    if attempt["status"] != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This quiz attempt has already been submitted.",
        )

    quiz_res = db.table("quizzes").select("*").eq("id", attempt["quiz_id"]).limit(1).execute()
    quiz = (quiz_res.data or [None])[0]
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    snapshot = attempt.get("question_snapshot") or []
    q_ids = [str(item["question_id"]) for item in snapshot]
    q_res = db.table("questions").select("*").in_("id", q_ids).execute() if q_ids else None
    q_map = {str(q["id"]): q for q in ((q_res.data if q_res else None) or [])}

    # Merge previously saved answers with any final batch sent on submit
    ans_res = db.table("answers").select("*").eq("attempt_id", attempt_id).execute()
    submitted_answers: Dict[str, Optional[str]] = {
        str(row["question_id"]): row.get("selected_answer")
        for row in (ans_res.data or [])
    }
    if extra_answers:
        allowed_qids = set(q_ids)
        for qid, val in extra_answers.items():
            if qid in allowed_qids:
                submitted_answers[qid] = val

    now = datetime.now(timezone.utc)
    _, _, expired_beyond_grace = compute_timing(
        attempt["started_at"], int(quiz["duration_minutes"]), now=now
    )
    final_status = "timed_out" if (timed_out or expired_beyond_grace) else "submitted"

    started_dt = parse_iso_datetime(attempt["started_at"])
    max_seconds = int(quiz["duration_minutes"]) * 60
    duration_seconds = min(max_seconds, max(1, int((now - started_dt).total_seconds())))

    evaluation = evaluate_attempt(
        snapshot=snapshot,
        questions_by_id=q_map,
        submitted_answers=submitted_answers,
        pass_percentage=int(quiz.get("pass_percentage") or 60),
    )

    # Persist evaluated answer rows
    now_iso = now.isoformat()
    if evaluation["answer_records"]:
        upsert_rows = [
            {
                "attempt_id": attempt_id,
                "question_id": rec["question_id"],
                "selected_answer": rec["selected_answer"],
                "is_correct": rec["is_correct"],
                "marks_obtained": rec["marks_obtained"],
                "answered_at": now_iso,
            }
            for rec in evaluation["answer_records"]
        ]
        db.table("answers").upsert(upsert_rows, on_conflict="attempt_id,question_id").execute()

    db.table("attempts").update(
        {
            "score": evaluation["score"],
            "total_marks": evaluation["total_marks"],
            "percentage": evaluation["percentage"],
            "status": final_status,
            "submitted_at": now_iso,
            "duration_seconds": duration_seconds,
        }
    ).eq("id", attempt_id).execute()

    return get_attempt_result(db, attempt_id, student_id, is_admin=False)


def get_attempt_result(
    db: Client,
    attempt_id: str,
    requester_id: str,
    is_admin: bool = False,
) -> Dict[str, Any]:
    """Return full evaluated result for a submitted attempt."""
    attempt_res = db.table("attempts").select("*").eq("id", attempt_id).limit(1).execute()
    attempts = attempt_res.data or []
    if not attempts:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result not found.")
    attempt = attempts[0]

    if not is_admin and str(attempt["student_id"]) != requester_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    if attempt["status"] == "in_progress":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Attempt is still in progress. Submit the quiz to view results.",
        )

    quiz_res = db.table("quizzes").select("*").eq("id", attempt["quiz_id"]).limit(1).execute()
    quiz = (quiz_res.data or [None])[0]
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    snapshot = attempt.get("question_snapshot") or []
    q_ids = [str(item["question_id"]) for item in snapshot]
    q_res = db.table("questions").select("*").in_("id", q_ids).execute() if q_ids else None
    q_map = {str(q["id"]): q for q in ((q_res.data if q_res else None) or [])}

    ans_res = db.table("answers").select("*").eq("attempt_id", attempt_id).execute()
    ans_map = {str(row["question_id"]): row for row in (ans_res.data or [])}

    feedback_mode = str(quiz.get("feedback_mode") or "immediate")
    review_available = is_admin or feedback_mode == "immediate" or (
        feedback_mode == "after_publish" and bool(quiz.get("is_published"))
    )

    correct_count = sum(1 for row in ans_map.values() if row.get("is_correct") is True)
    unanswered_count = sum(
        1 for qid in q_ids if not ans_map.get(qid, {}).get("selected_answer")
    )
    incorrect_count = max(0, len(q_ids) - correct_count - unanswered_count)
    pass_pct = int(quiz.get("pass_percentage") or 60)
    pct = float(attempt.get("percentage") or 0)

    return {
        "attempt_id": str(attempt["id"]),
        "quiz_id": str(quiz["id"]),
        "quiz_title": quiz["title"],
        "subject": quiz["subject"],
        "difficulty": quiz["difficulty"],
        "status": attempt["status"],
        "score": float(attempt.get("score") or 0),
        "total_marks": int(attempt.get("total_marks") or quiz["total_marks"]),
        "percentage": pct,
        "passed": pct >= pass_pct,
        "pass_percentage": pass_pct,
        "total_questions": len(q_ids),
        "correct_count": correct_count,
        "incorrect_count": incorrect_count,
        "unanswered_count": unanswered_count,
        "started_at": attempt["started_at"],
        "submitted_at": attempt.get("submitted_at"),
        "duration_seconds": int(attempt.get("duration_seconds") or 0),
        "feedback_mode": feedback_mode,
        "review_available": review_available,
        "answers": build_review_items(snapshot, q_map, ans_map, include_solutions=review_available),
    }


def compute_leaderboard(db: Client, subject: Optional[str] = None, limit: int = 25) -> List[Dict[str, Any]]:
    """Aggregate completed student attempts from database for leaderboard rankings."""
    attempts_res = (
        db.table("attempts")
        .select("student_id, quiz_id, score, total_marks, percentage, submitted_at, status")
        .in_("status", ["submitted", "timed_out"])
        .execute()
    )
    attempts = attempts_res.data or []
    if not attempts:
        return []

    quizzes_res = db.table("quizzes").select("id, subject").execute()
    quiz_subject = {str(q["id"]): q["subject"] for q in (quizzes_res.data or [])}

    profiles_res = db.table("profiles").select("id, full_name, role, avatar_url").execute()
    profiles = {str(p["id"]): p for p in (profiles_res.data or [])}

    grouped: Dict[str, Dict[str, Any]] = {}
    for att in attempts:
        sid = str(att["student_id"])
        q_subj = quiz_subject.get(str(att["quiz_id"]), "")
        if subject and subject != "All" and q_subj != subject:
            continue

        prof = profiles.get(sid)
        if not prof:
            continue

        entry = grouped.setdefault(
            sid,
            {
                "student_id": sid,
                "full_name": prof.get("full_name") or "Student",
                "avatar_url": prof.get("avatar_url"),
                "attempts_count": 0,
                "total_score": 0.0,
                "total_possible": 0,
                "percentages": [],
                "best_percentage": 0.0,
            },
        )
        pct = float(att.get("percentage") or 0)
        entry["attempts_count"] += 1
        entry["total_score"] += float(att.get("score") or 0)
        entry["total_possible"] += int(att.get("total_marks") or 0)
        entry["percentages"].append(pct)
        entry["best_percentage"] = max(entry["best_percentage"], pct)

    ranked = []
    for entry in grouped.values():
        avg_pct = round(sum(entry["percentages"]) / len(entry["percentages"]), 2)
        ranked.append(
            {
                "student_id": entry["student_id"],
                "full_name": entry["full_name"],
                "avatar_url": entry["avatar_url"],
                "attempts_count": entry["attempts_count"],
                "total_score": round(entry["total_score"], 2),
                "average_percentage": avg_pct,
                "best_percentage": round(entry["best_percentage"], 2),
            }
        )

    ranked.sort(
        key=lambda x: (-x["average_percentage"], -x["attempts_count"], -x["total_score"])
    )
    for idx, row in enumerate(ranked[:limit], start=1):
        row["rank"] = idx
    return ranked[:limit]


def compute_admin_analytics(db: Client) -> Dict[str, Any]:
    """Compute comprehensive real-time analytics from Supabase tables."""
    students_res = db.table("profiles").select("id, full_name, email, created_at").eq("role", "student").execute()
    quizzes_res = db.table("quizzes").select("*").execute()
    questions_res = db.table("questions").select("id, subject, difficulty").execute()
    attempts_res = (
        db.table("attempts")
        .select("id, student_id, quiz_id, score, total_marks, percentage, status, started_at, submitted_at, duration_seconds")
        .order("started_at", desc=True)
        .execute()
    )

    students = students_res.data or []
    quizzes = quizzes_res.data or []
    questions = questions_res.data or []
    attempts = attempts_res.data or []

    student_map = {str(s["id"]): s for s in students}
    quiz_map = {str(q["id"]): q for q in quizzes}
    completed = [a for a in attempts if a.get("status") in {"submitted", "timed_out"}]

    avg_score = (
        round(sum(float(a.get("percentage") or 0) for a in completed) / len(completed), 2)
        if completed
        else 0.0
    )

    pass_count = 0
    fail_count = 0
    subject_buckets: Dict[str, List[float]] = defaultdict(list)
    quiz_buckets: Dict[str, List[float]] = defaultdict(list)
    difficulty_buckets: Dict[str, List[float]] = defaultdict(list)
    trend_buckets: Dict[str, List[float]] = defaultdict(list)
    participating_students = set()

    for att in completed:
        participating_students.add(str(att["student_id"]))
        q = quiz_map.get(str(att["quiz_id"]), {})
        pct = float(att.get("percentage") or 0)
        pass_threshold = int(q.get("pass_percentage") or 60)
        if pct >= pass_threshold:
            pass_count += 1
        else:
            fail_count += 1

        subj = q.get("subject") or "General"
        diff = q.get("difficulty") or "Medium"
        title = q.get("title") or "Quiz"
        subject_buckets[subj].append(pct)
        quiz_buckets[title].append(pct)
        difficulty_buckets[diff].append(pct)

        date_key = str(att.get("submitted_at") or att.get("started_at") or "")[:10]
        if date_key:
            trend_buckets[date_key].append(pct)

    subject_performance = [
        {
            "subject": subj,
            "average_score": round(sum(vals) / len(vals), 2),
            "attempts": len(vals),
        }
        for subj, vals in sorted(subject_buckets.items())
    ]

    quiz_performance = [
        {
            "quiz": title,
            "average_score": round(sum(vals) / len(vals), 2),
            "attempts": len(vals),
        }
        for title, vals in sorted(quiz_buckets.items())
    ]

    difficulty_performance = [
        {
            "difficulty": diff,
            "average_score": round(sum(vals) / len(vals), 2),
            "attempts": len(vals),
        }
        for diff, vals in sorted(difficulty_buckets.items())
    ]

    performance_trends = [
        {
            "date": date_key,
            "average_score": round(sum(vals) / len(vals), 2),
            "attempts": len(vals),
        }
        for date_key, vals in sorted(trend_buckets.items())[-14:]
    ]

    recent_activity = []
    for att in completed[:10]:
        st = student_map.get(str(att["student_id"]), {})
        qz = quiz_map.get(str(att["quiz_id"]), {})
        recent_activity.append(
            {
                "attempt_id": str(att["id"]),
                "student_name": st.get("full_name") or "Student",
                "student_email": st.get("email") or "",
                "quiz_title": qz.get("title") or "Quiz",
                "subject": qz.get("subject") or "",
                "score": float(att.get("score") or 0),
                "total_marks": int(att.get("total_marks") or 0),
                "percentage": float(att.get("percentage") or 0),
                "status": att.get("status"),
                "submitted_at": att.get("submitted_at") or att.get("started_at"),
            }
        )

    return {
        "summary": {
            "total_students": len(students),
            "active_participants": len(participating_students),
            "total_quizzes": len(quizzes),
            "published_quizzes": sum(1 for q in quizzes if q.get("is_published")),
            "total_questions": len(questions),
            "total_attempts": len(completed),
            "average_score": avg_score,
            "pass_count": pass_count,
            "fail_count": fail_count,
            "pass_rate": round((pass_count / len(completed)) * 100, 2) if completed else 0.0,
        },
        "subject_performance": subject_performance,
        "quiz_performance": quiz_performance,
        "difficulty_performance": difficulty_performance,
        "performance_trends": performance_trends,
        "recent_activity": recent_activity,
    }


def export_attempts_csv(db: Client, quiz_id: Optional[str] = None) -> str:
    """Generate a CSV report of completed quiz attempts."""
    query = (
        db.table("attempts")
        .select("*")
        .in_("status", ["submitted", "timed_out"])
        .order("submitted_at", desc=True)
    )
    if quiz_id:
        query = query.eq("quiz_id", quiz_id)
    attempts = query.execute().data or []

    profiles = {
        str(p["id"]): p
        for p in (db.table("profiles").select("id, full_name, email").execute().data or [])
    }
    quizzes = {
        str(q["id"]): q
        for q in (db.table("quizzes").select("id, title, subject, difficulty, pass_percentage").execute().data or [])
    }

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Attempt ID",
            "Student Name",
            "Student Email",
            "Quiz Title",
            "Subject",
            "Difficulty",
            "Score",
            "Total Marks",
            "Percentage",
            "Result",
            "Status",
            "Duration (sec)",
            "Submitted At",
        ]
    )

    for att in attempts:
        prof = profiles.get(str(att["student_id"]), {})
        qz = quizzes.get(str(att["quiz_id"]), {})
        pct = float(att.get("percentage") or 0)
        pass_pct = int(qz.get("pass_percentage") or 60)
        writer.writerow(
            [
                att["id"],
                prof.get("full_name", "Student"),
                prof.get("email", ""),
                qz.get("title", "Quiz"),
                qz.get("subject", ""),
                qz.get("difficulty", ""),
                att.get("score", 0),
                att.get("total_marks", 0),
                pct,
                "Pass" if pct >= pass_pct else "Needs Improvement",
                att.get("status", ""),
                att.get("duration_seconds", 0),
                att.get("submitted_at", ""),
            ]
        )

    return output.getvalue()
