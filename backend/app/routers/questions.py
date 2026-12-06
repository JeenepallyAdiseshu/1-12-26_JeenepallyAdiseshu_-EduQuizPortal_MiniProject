"""Admin Question Bank CRUD and search/filter endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, require_admin
from app.schemas.question import QuestionBulkCreate, QuestionCreate, QuestionUpdate

router = APIRouter(prefix="/api/questions", tags=["Question Bank"])


@router.get("")
def list_questions(
    subject: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: list, search, and filter all questions in the Question Bank."""
    query = db.table("questions").select("*").order("created_at", desc=True)
    if subject and subject != "All":
        query = query.eq("subject", subject)
    if difficulty and difficulty != "All":
        query = query.eq("difficulty", difficulty)

    rows = query.execute().data or []
    if search:
        term = search.strip().lower()
        rows = [
            q
            for q in rows
            if term in (q.get("question_text") or "").lower()
            or term in (q.get("subject") or "").lower()
            or term in (q.get("explanation") or "").lower()
        ]
    return {"questions": rows, "total": len(rows)}


@router.get("/{question_id}")
def get_question(
    question_id: str,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: get a single question by ID."""
    res = db.table("questions").select("*").eq("id", question_id).limit(1).execute()
    rows = res.data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")
    return {"question": rows[0]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_question(
    payload: QuestionCreate,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: add a new question to the Question Bank."""
    record = payload.model_dump()
    record["created_by"] = admin.id
    res = db.table("questions").insert(record).execute()
    created = (res.data or [None])[0]
    if not created:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create question.",
        )
    return {"question": created}


@router.post("/bulk", status_code=status.HTTP_201_CREATED)
def create_questions_bulk(
    payload: QuestionBulkCreate,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: save multiple questions at once (e.g. approved from AI Quiz Generator)."""
    records = [{**q.model_dump(), "created_by": admin.id} for q in payload.questions]
    res = db.table("questions").insert(records).execute()
    created = res.data or []
    return {"questions": created, "count": len(created)}


@router.put("/{question_id}")
def update_question(
    question_id: str,
    payload: QuestionUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: update an existing question."""
    existing = db.table("questions").select("*").eq("id", question_id).limit(1).execute().data or []
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        return {"question": existing[0]}

    merged = {**existing[0], **updates}
    opt_map = {
        "A": merged.get("option_1"),
        "B": merged.get("option_2"),
        "C": merged.get("option_3"),
        "D": merged.get("option_4"),
    }
    if not opt_map.get(merged.get("correct_answer")):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Correct answer must point to a non-empty option.",
        )

    res = db.table("questions").update(updates).eq("id", question_id).execute()
    return {"question": (res.data or [merged])[0]}


@router.delete("/{question_id}")
def delete_question(
    question_id: str,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin only: delete a question and unlink dependent quiz_questions/answers safely."""
    existing = db.table("questions").select("id").eq("id", question_id).limit(1).execute().data or []
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")

    db.table("answers").delete().eq("question_id", question_id).execute()
    db.table("quiz_questions").delete().eq("question_id", question_id).execute()
    db.table("questions").delete().eq("id", question_id).execute()
    return {"deleted": True, "id": question_id}
