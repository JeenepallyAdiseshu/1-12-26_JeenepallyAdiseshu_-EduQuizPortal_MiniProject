"""Student and Admin Result endpoints."""

from fastapi import APIRouter, Depends
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas.attempt import AttemptResultResponse
from app.services.quiz_service import get_attempt_result

router = APIRouter(prefix="/api/results", tags=["Results"])


@router.get("/my")
def list_my_results(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """List completed quiz results for the authenticated student."""
    res = (
        db.table("attempts")
        .select("*")
        .eq("student_id", current_user.id)
        .in_("status", ["submitted", "timed_out"])
        .order("submitted_at", desc=True)
        .execute()
    )
    attempts = res.data or []
    quiz_ids = list({str(a["quiz_id"]) for a in attempts})
    quiz_map = {}
    if quiz_ids:
        q_res = db.table("quizzes").select("id, title, subject, difficulty, pass_percentage").in_("id", quiz_ids).execute()
        quiz_map = {str(q["id"]): q for q in (q_res.data or [])}

    results = []
    subject_stats = {}
    for a in attempts:
        qz = quiz_map.get(str(a["quiz_id"]), {})
        subj = qz.get("subject", "General")
        pct = float(a.get("percentage") or 0)
        pass_pct = int(qz.get("pass_percentage") or 60)
        results.append(
            {
                "attempt_id": str(a["id"]),
                "quiz_id": str(a["quiz_id"]),
                "quiz_title": qz.get("title", "Quiz"),
                "subject": subj,
                "difficulty": qz.get("difficulty", ""),
                "score": float(a.get("score") or 0),
                "total_marks": int(a.get("total_marks") or 0),
                "percentage": pct,
                "passed": pct >= pass_pct,
                "status": a["status"],
                "duration_seconds": int(a.get("duration_seconds") or 0),
                "submitted_at": a.get("submitted_at") or a.get("started_at"),
            }
        )
        sb = subject_stats.setdefault(subj, {"attempts": 0, "percentages": []})
        sb["attempts"] += 1
        sb["percentages"].append(pct)

    subject_breakdown = [
        {
            "subject": subj,
            "attempts": info["attempts"],
            "average_score": round(sum(info["percentages"]) / len(info["percentages"]), 2),
        }
        for subj, info in sorted(subject_stats.items())
    ]

    avg = (
        round(sum(r["percentage"] for r in results) / len(results), 2)
        if results
        else 0.0
    )

    return {
        "results": results,
        "summary": {
            "completed_count": len(results),
            "average_score": avg,
            "best_score": max((r["percentage"] for r in results), default=0.0),
            "passed_count": sum(1 for r in results if r["passed"]),
        },
        "subject_breakdown": subject_breakdown,
    }


@router.get("/{attempt_id}", response_model=AttemptResultResponse)
def get_result_detail(
    attempt_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Fetch detailed score breakdown and answer review for a completed attempt."""
    return get_attempt_result(
        db=db,
        attempt_id=attempt_id,
        requester_id=current_user.id,
        is_admin=current_user.role == "admin",
    )
