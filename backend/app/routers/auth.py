"""Authentication and profile endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas.auth import ProfileResponse, ProfileUpdateRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/me", response_model=ProfileResponse)
def get_my_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Return the authenticated user's profile and verified database role."""
    res = db.table("profiles").select("*").eq("id", current_user.id).limit(1).execute()
    rows = res.data or []
    if not rows:
        return ProfileResponse(
            id=current_user.id,
            full_name=current_user.full_name,
            email=current_user.email,
            role=current_user.role,
            avatar_url=current_user.avatar_url,
        )
    row = rows[0]
    return ProfileResponse(
        id=str(row["id"]),
        full_name=row["full_name"],
        email=row["email"],
        role=row["role"],
        avatar_url=row.get("avatar_url"),
        created_at=row.get("created_at"),
    )


@router.put("/profile", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Update permitted profile fields (never allows role changes)."""
    updates = {"full_name": payload.full_name.strip()}
    if payload.avatar_url is not None:
        updates["avatar_url"] = payload.avatar_url.strip() or None

    res = (
        db.table("profiles")
        .update(updates)
        .eq("id", current_user.id)
        .execute()
    )
    rows = res.data or []
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found.",
        )
    row = rows[0]
    return ProfileResponse(
        id=str(row["id"]),
        full_name=row["full_name"],
        email=row["email"],
        role=row["role"],
        avatar_url=row.get("avatar_url"),
        created_at=row.get("created_at"),
    )
