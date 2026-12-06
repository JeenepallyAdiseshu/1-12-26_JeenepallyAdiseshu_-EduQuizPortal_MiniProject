"""Pure domain logic for randomization, timer calculation, and quiz scoring."""

import random
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple


OPTION_COLUMNS = [
    ("A", "option_1"),
    ("B", "option_2"),
    ("C", "option_3"),
    ("D", "option_4"),
]

TIMER_GRACE_SECONDS = 15


def parse_iso_datetime(value: str) -> datetime:
    """Parse an ISO-8601 timestamp string into a UTC-aware datetime."""
    normalized = value.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_timing(started_at_iso: str, duration_minutes: int, now: Optional[datetime] = None) -> Tuple[str, int, bool]:
    """Return (expires_at_iso, remaining_seconds, is_expired_beyond_grace)."""
    current = now or datetime.now(timezone.utc)
    started = parse_iso_datetime(started_at_iso)
    expires_at = started + timedelta(minutes=duration_minutes)
    remaining = max(0, int((expires_at - current).total_seconds()))
    expired_beyond_grace = current > (expires_at + timedelta(seconds=TIMER_GRACE_SECONDS))
    return expires_at.isoformat(), remaining, expired_beyond_grace


def build_question_snapshot(
    quiz_questions: List[Dict[str, Any]],
    shuffle_questions: bool = True,
    shuffle_options: bool = True,
    rng: Optional[random.Random] = None,
) -> List[Dict[str, Any]]:
    """Build a deterministic per-attempt snapshot storing question IDs, marks, and option key order.

    Each item looks like:
    {
        "question_id": "...",
        "marks": 1,
        "option_keys": ["C", "A", "D", "B"]  # original option letters in display order
    }
    """
    generator = rng or random
    ordered = list(quiz_questions)
    if shuffle_questions:
        generator.shuffle(ordered)

    snapshot: List[Dict[str, Any]] = []
    for item in ordered:
        q = item["question"]
        available_keys = [
            key
            for key, col in OPTION_COLUMNS
            if q.get(col) is not None and str(q.get(col)).strip() != ""
        ]
        if shuffle_options:
            generator.shuffle(available_keys)
        snapshot.append(
            {
                "question_id": str(q["id"]),
                "marks": int(item.get("marks") or 1),
                "option_keys": available_keys,
            }
        )
    return snapshot


def sanitize_questions_for_student(
    snapshot: List[Dict[str, Any]],
    questions_by_id: Dict[str, Dict[str, Any]],
    saved_answers_by_qid: Dict[str, str],
) -> List[Dict[str, Any]]:
    """Return attempt questions without correct_answer or explanation."""
    col_map = dict(OPTION_COLUMNS)
    sanitized: List[Dict[str, Any]] = []
    for entry in snapshot:
        qid = str(entry["question_id"])
        q = questions_by_id.get(qid)
        if not q:
            continue
        options = []
        for key in entry.get("option_keys", ["A", "B", "C", "D"]):
            col = col_map.get(key)
            text = q.get(col) if col else None
            if text is not None and str(text).strip() != "":
                options.append({"key": key, "text": str(text)})
        sanitized.append(
            {
                "question_id": qid,
                "question_text": q["question_text"],
                "subject": q["subject"],
                "difficulty": q["difficulty"],
                "marks": int(entry.get("marks") or 1),
                "options": options,
                "selected_answer": saved_answers_by_qid.get(qid),
            }
        )
    return sanitized


def evaluate_attempt(
    snapshot: List[Dict[str, Any]],
    questions_by_id: Dict[str, Dict[str, Any]],
    submitted_answers: Dict[str, Optional[str]],
    pass_percentage: int = 60,
) -> Dict[str, Any]:
    """Score an attempt on the server and return evaluated metrics + per-question answer rows."""
    total_marks = 0
    obtained_marks = 0.0
    correct_count = 0
    incorrect_count = 0
    unanswered_count = 0
    answer_records: List[Dict[str, Any]] = []

    for entry in snapshot:
        qid = str(entry["question_id"])
        max_marks = int(entry.get("marks") or 1)
        total_marks += max_marks

        q = questions_by_id.get(qid)
        if not q:
            unanswered_count += 1
            continue

        selected = submitted_answers.get(qid)
        correct_key = str(q["correct_answer"]).strip().upper()

        if not selected:
            unanswered_count += 1
            is_correct = False
            marks = 0.0
        elif str(selected).strip().upper() == correct_key:
            correct_count += 1
            is_correct = True
            marks = float(max_marks)
            obtained_marks += marks
        else:
            incorrect_count += 1
            is_correct = False
            marks = 0.0

        answer_records.append(
            {
                "question_id": qid,
                "selected_answer": selected,
                "is_correct": is_correct,
                "marks_obtained": marks,
                "max_marks": max_marks,
            }
        )

    percentage = round((obtained_marks / total_marks) * 100, 2) if total_marks > 0 else 0.0
    passed = percentage >= pass_percentage

    return {
        "score": round(obtained_marks, 2),
        "total_marks": total_marks,
        "percentage": percentage,
        "passed": passed,
        "total_questions": len(snapshot),
        "correct_count": correct_count,
        "incorrect_count": incorrect_count,
        "unanswered_count": unanswered_count,
        "answer_records": answer_records,
    }


def build_review_items(
    snapshot: List[Dict[str, Any]],
    questions_by_id: Dict[str, Dict[str, Any]],
    answers_by_qid: Dict[str, Dict[str, Any]],
    include_solutions: bool,
) -> List[Dict[str, Any]]:
    """Build post-submission review list respecting quiz feedback settings."""
    items: List[Dict[str, Any]] = []
    for entry in snapshot:
        qid = str(entry["question_id"])
        q = questions_by_id.get(qid)
        if not q:
            continue
        ans = answers_by_qid.get(qid, {})
        options_dict = {
            key: str(q[col])
            for key, col in OPTION_COLUMNS
            if q.get(col) is not None and str(q.get(col)).strip() != ""
        }
        items.append(
            {
                "question_id": qid,
                "question_text": q["question_text"],
                "options": options_dict,
                "selected_answer": ans.get("selected_answer"),
                "correct_answer": q["correct_answer"] if include_solutions else None,
                "is_correct": ans.get("is_correct") if include_solutions else None,
                "marks_obtained": float(ans.get("marks_obtained") or 0),
                "max_marks": int(entry.get("marks") or 1),
                "explanation": (q.get("explanation") or "") if include_solutions else None,
            }
        )
    return items
