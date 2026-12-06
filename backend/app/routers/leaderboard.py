"""Leaderboard endpoints powered by real attempt scores."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user
from app.services.quiz_service import compute_leaderboard

router = APIRouter(prefix="/api/leaderboard", tags=["Leaderboard"])


@router.get("")
def get_leaderboard(
    subject: Optional[str] = Query(default=None),
    limit: int = Query(default=25, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Return top-performing students and the current user's rank."""
    entries = compute_leaderboard(db, subject=subject, limit=limit)
    my_rank = next(
        (row for row in entries if row["student_id"] == current_user.id),
        None,
    )
    return {"leaderboard": entries, "current_user_rank": my_rank}
