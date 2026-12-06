"""Admin Student Management & Subjects Management endpoints."""

import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user, require_admin
from app.schemas.auth import SubjectCreateRequest

router = APIRouter(prefix="/api", tags=["Users & Subjects"])


@router.get("/subjects")
def list_subjects(
    _current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """List all configured subjects."""
    res = db.table("subjects").select("*").order("name").execute()
    return {"subjects": res.data or []}


@router.post("/subjects", status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectCreateRequest,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Allow administrators to add a new subject."""
    name = payload.name.strip()
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    existing = db.table("subjects").select("id").eq("slug", slug).execute().data or []
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Subject '{name}' already exists.",
        )

    res = (
        db.table("subjects")
        .insert(
            {
                "name": name,
                "slug": slug,
                "short_code": payload.short_code.strip().upper()[:4],
                "description": (payload.description or "").strip(),
            }
        )
        .execute()
    )
    return {"subject": (res.data or [None])[0]}


@router.get("/users/students")
def list_students(
    search: Optional[str] = Query(default=None),
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin endpoint: list registered students with attempt counts and average scores."""
    students_res = (
        db.table("profiles")
        .select("id, full_name, email, role, avatar_url, created_at")
        .eq("role", "student")
        .order("created_at", desc=True)
        .execute()
    )
    students = students_res.data or []
    if search:
        q = search.strip().lower()
        students = [
            s
            for s in students
            if q in (s.get("full_name") or "").lower()
            or q in (s.get("email") or "").lower()
        ]

    attempts_res = (
        db.table("attempts")
        .select("student_id, percentage, score, total_marks, status, submitted_at, started_at")
        .in_("status", ["submitted", "timed_out"])
        .execute()
    )
    attempts = attempts_res.data or []

    stats_by_student = {}
    for att in attempts:
        sid = str(att["student_id"])
        bucket = stats_by_student.setdefault(
            sid, {"count": 0, "pcts": [], "last_activity": None}
        )
        bucket["count"] += 1
        bucket["pcts"].append(float(att.get("percentage") or 0))
        ts = att.get("submitted_at") or att.get("started_at")
        if ts and (not bucket["last_activity"] or ts > bucket["last_activity"]):
            bucket["last_activity"] = ts

    enriched = []
    for s in students:
        sid = str(s["id"])
        st = stats_by_student.get(sid, {"count": 0, "pcts": [], "last_activity": None})
        avg_pct = round(sum(st["pcts"]) / len(st["pcts"]), 2) if st["pcts"] else 0.0
        enriched.append(
            {
                **s,
                "attempts_count": st["count"],
                "average_score": avg_pct,
                "last_activity": st["last_activity"],
            }
        )

    return {"students": enriched}


@router.get("/users/students/{student_id}")
def get_student_detail(
    student_id: str,
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Admin endpoint: view a specific student's profile and quiz attempt history."""
    prof_res = (
        db.table("profiles")
        .select("id, full_name, email, role, avatar_url, created_at")
        .eq("id", student_id)
        .limit(1)
        .execute()
    )
    profiles = prof_res.data or []
    if not profiles:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")

    attempts_res = (
        db.table("attempts")
        .select("*")
        .eq("student_id", student_id)
        .order("started_at", desc=True)
        .execute()
    )
    attempts = attempts_res.data or []
    quiz_ids = list({str(a["quiz_id"]) for a in attempts})
    quiz_map = {}
    if quiz_ids:
        q_res = db.table("quizzes").select("id, title, subject, difficulty").in_("id", quiz_ids).execute()
        quiz_map = {str(q["id"]): q for q in (q_res.data or [])}

    history = []
    for a in attempts:
        qz = quiz_map.get(str(a["quiz_id"]), {})
        history.append(
            {
                "attempt_id": str(a["id"]),
                "quiz_id": str(a["quiz_id"]),
                "quiz_title": qz.get("title", "Quiz"),
                "subject": qz.get("subject", ""),
                "difficulty": qz.get("difficulty", ""),
                "score": float(a.get("score") or 0),
                "total_marks": int(a.get("total_marks") or 0),
                "percentage": float(a.get("percentage") or 0),
                "status": a["status"],
                "started_at": a["started_at"],
                "submitted_at": a.get("submitted_at"),
                "duration_seconds": int(a.get("duration_seconds") or 0),
            }
        )

    completed = [h for h in history if h["status"] in {"submitted", "timed_out"}]
    avg_pct = (
        round(sum(h["percentage"] for h in completed) / len(completed), 2)
        if completed
        else 0.0
    )

    return {
        "student": profiles[0],
        "stats": {
            "total_attempts": len(completed),
            "average_score": avg_pct,
            "best_score": max((h["percentage"] for h in completed), default=0.0),
        },
        "attempts": history,
    }
