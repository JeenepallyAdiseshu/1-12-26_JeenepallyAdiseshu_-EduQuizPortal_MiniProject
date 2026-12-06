"""Quiz Management endpoints for Admins and Quiz Discovery for Students."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user, require_admin
from app.schemas.quiz import (
    QuizCreate,
    QuizPublishToggle,
    QuizQuestionsUpdate,
    QuizUpdate,
)

router = APIRouter(prefix="/api/quizzes", tags=["Quizzes"])


@router.get("")
def list_quizzes(
    subject: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    include_unpublished: bool = Query(default=False),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """List quizzes. Students see only published quizzes; admins can view all."""
    query = db.table("quizzes").select("*").order("created_at", desc=True)

    if current_user.role != "admin" or not include_unpublished:
        query = query.eq("is_published", True)
    if subject and subject != "All":
        query = query.eq("subject", subject)
    if difficulty and difficulty != "All":
        query = query.eq("difficulty", difficulty)

    quizzes = query.execute().data or []

    # Attach assigned question counts
    qq_rows = db.table("quiz_questions").select("quiz_id").execute().data or []
    counts = {}
    for row in qq_rows:
        qid = str(row["quiz_id"])
        counts[qid] = counts.get(qid, 0) + 1

    for qz in quizzes:
        qz["assigned_question_count"] = counts.get(str(qz["id"]), 0)

    if search:
        term = search.strip().lower()
        quizzes = [
            q
            for q in quizzes
            if term in (q.get("title") or "").lower()
            or term in (q.get("subject") or "").lower()
            or term in (q.get("description") or "").lower()
        ]

    return {"quizzes": quizzes}


@router.get("/{quiz_id}")
def get_quiz_detail(
    quiz_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Return quiz metadata. Only admins receive assigned question IDs with full details."""
    res = db.table("quizzes").select("*").eq("id", quiz_id).limit(1).execute()
    quizzes = res.data or []
    if not quizzes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    quiz = quizzes[0]
    if not quiz.get("is_published") and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This quiz is not published.",
        )

    qq_rows = (
        db.table("quiz_questions")
        .select("id, question_id, marks, question_order")
        .eq("quiz_id", quiz_id)
        .order("question_order")
        .execute()
        .data
        or []
    )

    if current_user.role == "admin":
        q_ids = [str(r["question_id"]) for r in qq_rows]
        q_map = {}
        if q_ids:
            q_data = db.table("questions").select("*").in_("id", q_ids).execute().data or []
            q_map = {str(q["id"]): q for q in q_data}
        quiz["questions"] = [
            {**r, "question": q_map.get(str(r["question_id"]))}
            for r in qq_rows
            if q_map.get(str(r["question_id"]))
        ]
    else:
        quiz["assigned_question_count"] = len(qq_rows)

    return {"quiz": quiz}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_quiz(
    payload: QuizCreate,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: create a quiz and attach selected or subject-matched questions."""
    quiz_data = {
        "title": payload.title.strip(),
        "description": (payload.description or "").strip(),
        "subject": payload.subject.strip(),
        "difficulty": payload.difficulty,
        "total_marks": payload.total_marks,
        "question_count": payload.question_count,
        "duration_minutes": payload.duration_minutes,
        "is_published": payload.is_published,
        "feedback_mode": payload.feedback_mode,
        "shuffle_questions": payload.shuffle_questions,
        "shuffle_options": payload.shuffle_options,
        "pass_percentage": payload.pass_percentage,
        "created_by": admin.id,
    }
    res = db.table("quizzes").insert(quiz_data).execute()
    quiz = (res.data or [None])[0]
    if not quiz:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create quiz.",
        )

    quiz_id = str(quiz["id"])
    selected_ids = list(dict.fromkeys(payload.question_ids or []))

    if not selected_ids and payload.auto_select_questions:
        pool = (
            db.table("questions")
            .select("id")
            .eq("subject", quiz["subject"])
            .limit(payload.question_count)
            .execute()
            .data
            or []
        )
        selected_ids = [str(row["id"]) for row in pool]

    if selected_ids:
        marks_per_q = max(1, payload.total_marks // len(selected_ids))
        qq_records = [
            {
                "quiz_id": quiz_id,
                "question_id": qid,
                "marks": marks_per_q,
                "question_order": idx + 1,
            }
            for idx, qid in enumerate(selected_ids)
        ]
        db.table("quiz_questions").insert(qq_records).execute()
        quiz["assigned_question_count"] = len(qq_records)
    else:
        quiz["assigned_question_count"] = 0

    return {"quiz": quiz}


@router.put("/{quiz_id}")
def update_quiz(
    quiz_id: str,
    payload: QuizUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: edit quiz settings."""
    existing = db.table("quizzes").select("*").eq("id", quiz_id).limit(1).execute().data or []
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        return {"quiz": existing[0]}

    res = db.table("quizzes").update(updates).eq("id", quiz_id).execute()
    return {"quiz": (res.data or [existing[0]])[0]}


@router.patch("/{quiz_id}/publish")
def toggle_quiz_publish(
    quiz_id: str,
    payload: QuizPublishToggle,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: publish or unpublish a quiz."""
    existing = db.table("quizzes").select("id, subject, question_count").eq("id", quiz_id).limit(1).execute().data or []
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    if payload.is_published:
        assigned = db.table("quiz_questions").select("id").eq("quiz_id", quiz_id).execute().data or []
        if not assigned:
            subject_qs = (
                db.table("questions")
                .select("id")
                .eq("subject", existing[0]["subject"])
                .limit(1)
                .execute()
                .data
                or []
            )
            if not subject_qs:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assign at least one question before publishing this quiz.",
                )

    res = (
        db.table("quizzes")
        .update({"is_published": payload.is_published})
        .eq("id", quiz_id)
        .execute()
    )
    return {"quiz": (res.data or [None])[0]}


@router.put("/{quiz_id}/questions")
def update_quiz_questions(
    quiz_id: str,
    payload: QuizQuestionsUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: replace the ordered set of questions assigned to a quiz."""
    existing = db.table("quizzes").select("*").eq("id", quiz_id).limit(1).execute().data or []
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    db.table("quiz_questions").delete().eq("quiz_id", quiz_id).execute()

    if payload.items:
        rows = [
            {
                "quiz_id": quiz_id,
                "question_id": item.question_id,
                "marks": item.marks,
                "question_order": item.question_order,
            }
            for item in payload.items
        ]
        db.table("quiz_questions").insert(rows).execute()
        total_marks = sum(item.marks for item in payload.items)
        db.table("quizzes").update(
            {"question_count": len(rows), "total_marks": total_marks}
        ).eq("id", quiz_id).execute()

    return {"updated": True, "count": len(payload.items)}


@router.delete("/{quiz_id}")
def delete_quiz(
    quiz_id: str,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: delete a quiz and safely clean up dependent records."""
    existing = db.table("quizzes").select("id").eq("id", quiz_id).limit(1).execute().data or []
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    attempts = db.table("attempts").select("id").eq("quiz_id", quiz_id).execute().data or []
    attempt_ids = [str(a["id"]) for a in attempts]
    if attempt_ids:
        db.table("answers").delete().in_("attempt_id", attempt_ids).execute()
        db.table("attempts").delete().in_("id", attempt_ids).execute()

    db.table("quiz_questions").delete().eq("quiz_id", quiz_id).execute()
    db.table("reports").update({"quiz_id": None}).eq("quiz_id", quiz_id).execute()
    db.table("quizzes").delete().eq("id", quiz_id).execute()
    return {"deleted": True, "id": quiz_id}
