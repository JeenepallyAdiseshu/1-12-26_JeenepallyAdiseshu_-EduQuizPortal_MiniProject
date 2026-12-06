"""Quiz Attempt lifecycle endpoints (start, fetch state, save answer, submit)."""

from fastapi import APIRouter, Depends, status
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas.attempt import (
    AttemptResultResponse,
    AttemptStartRequest,
    AttemptStateResponse,
    SaveAnswerRequest,
    SubmitAttemptRequest,
)
from app.services.quiz_service import (
    finalize_attempt,
    get_attempt_state,
    save_student_answer,
    start_or_resume_attempt,
)

router = APIRouter(prefix="/api/attempts", tags=["Quiz Attempts"])


@router.get("/my")
def list_my_attempts(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """List all attempts started by the current user."""
    res = (
        db.table("attempts")
        .select("id, quiz_id, score, total_marks, percentage, status, started_at, submitted_at, duration_seconds")
        .eq("student_id", current_user.id)
        .order("started_at", desc=True)
        .execute()
    )
    attempts = res.data or []
    quiz_ids = list({str(a["quiz_id"]) for a in attempts})
    quiz_map = {}
    if quiz_ids:
        q_res = db.table("quizzes").select("id, title, subject, difficulty, duration_minutes, pass_percentage").in_("id", quiz_ids).execute()
        quiz_map = {str(q["id"]): q for q in (q_res.data or [])}

    enriched = []
    for a in attempts:
        qz = quiz_map.get(str(a["quiz_id"]), {})
        pass_pct = int(qz.get("pass_percentage") or 60)
        pct = float(a.get("percentage") or 0)
        enriched.append(
            {
                **a,
                "attempt_id": str(a["id"]),
                "quiz_title": qz.get("title", "Quiz"),
                "subject": qz.get("subject", ""),
                "difficulty": qz.get("difficulty", ""),
                "duration_minutes": qz.get("duration_minutes", 10),
                "passed": pct >= pass_pct if a["status"] != "in_progress" else None,
            }
        )
    return {"attempts": enriched}


@router.post("/start", response_model=AttemptStateResponse, status_code=status.HTTP_201_CREATED)
def start_attempt(
    payload: AttemptStartRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Start a new quiz attempt (or resume an active unexpired one)."""
    return start_or_resume_attempt(db, current_user.id, payload.quiz_id)


@router.get("/{attempt_id}", response_model=AttemptStateResponse)
def fetch_attempt(
    attempt_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Retrieve sanitized questions and timer state for an attempt."""
    return get_attempt_state(db, attempt_id, current_user.id)


@router.put("/{attempt_id}/answer")
def save_answer(
    attempt_id: str,
    payload: SaveAnswerRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Save or update a student's selected answer for one question."""
    return save_student_answer(
        db=db,
        attempt_id=attempt_id,
        student_id=current_user.id,
        question_id=payload.question_id,
        selected_answer=payload.selected_answer,
    )


@router.post("/{attempt_id}/submit", response_model=AttemptResultResponse)
def submit_attempt(
    attempt_id: str,
    payload: SubmitAttemptRequest = SubmitAttemptRequest(),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Finalize and score a quiz attempt on the server."""
    return finalize_attempt(
        db=db,
        attempt_id=attempt_id,
        student_id=current_user.id,
        extra_answers=payload.answers,
        timed_out=False,
    )
