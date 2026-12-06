"""Analytics and Reports endpoints for Admins and Students."""

from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user, require_admin
from app.schemas.analytics import ReportCreateRequest
from app.services.quiz_service import (
    compute_admin_analytics,
    compute_leaderboard,
    export_attempts_csv,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Reports"])


@router.get("/admin")
def get_admin_analytics(
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Return complete platform analytics from Supabase records."""
    return compute_admin_analytics(db)


@router.get("/student")
def get_student_dashboard_stats(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Return dashboard statistics for the authenticated student."""
    quizzes = db.table("quizzes").select("id").eq("is_published", True).execute().data or []
    attempts = (
        db.table("attempts")
        .select("id, quiz_id, score, total_marks, percentage, status, submitted_at, started_at")
        .eq("student_id", current_user.id)
        .order("started_at", desc=True)
        .execute()
        .data
        or []
    )
    completed = [a for a in attempts if a.get("status") in {"submitted", "timed_out"}]
    avg = (
        round(sum(float(a.get("percentage") or 0) for a in completed) / len(completed), 2)
        if completed
        else 0.0
    )
    completed_quiz_ids = {str(a["quiz_id"]) for a in completed}

    leaderboard = compute_leaderboard(db, limit=100)
    my_entry = next((r for r in leaderboard if r["student_id"] == current_user.id), None)

    return {
        "available_quizzes": len(quizzes),
        "completed_quizzes": len(completed_quiz_ids),
        "total_attempts": len(completed),
        "average_score": avg,
        "leaderboard_rank": my_entry["rank"] if my_entry else None,
        "total_ranked_students": len(leaderboard),
    }


@router.get("/reports")
def list_reports(
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """List saved administrative reports."""
    res = db.table("reports").select("*").order("generated_at", desc=True).limit(50).execute()
    return {"reports": res.data or []}


@router.post("/reports", status_code=status.HTTP_201_CREATED)
def generate_and_save_report(
    payload: ReportCreateRequest,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Snapshot current platform analytics into the reports table."""
    analytics = compute_admin_analytics(db)
    summary = payload.summary.strip() if payload.summary else (
        f"{analytics['summary']['total_attempts']} attempts across "
        f"{analytics['summary']['total_quizzes']} quizzes with "
        f"{analytics['summary']['average_score']}% average score."
    )
    res = (
        db.table("reports")
        .insert(
            {
                "admin_id": admin.id,
                "quiz_id": payload.quiz_id,
                "title": payload.title.strip(),
                "summary": summary,
                "report_data": analytics,
            }
        )
        .execute()
    )
    return {"report": (res.data or [None])[0]}


@router.get("/reports/csv")
def download_reports_csv(
    quiz_id: Optional[str] = Query(default=None),
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
):
    """Export completed quiz attempts as downloadable CSV."""
    csv_text = export_attempts_csv(db, quiz_id=quiz_id)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="eduquiz-performance-report.csv"'
        },
    )
