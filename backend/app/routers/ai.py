"""AI Quiz Generator (Admin) and AI Learning Assistant (Student) endpoints."""

from fastapi import APIRouter, Depends
from supabase import Client

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user, require_admin
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIQuizGenerateRequest,
    AIQuizGenerateResponse,
)
from app.services.gemini_service import ask_learning_assistant, generate_quiz_questions

router = APIRouter(prefix="/api/ai", tags=["AI Services"])


@router.post("/generate-quiz", response_model=AIQuizGenerateResponse)
def ai_generate_quiz(
    payload: AIQuizGenerateRequest,
    admin: AuthenticatedUser = Depends(require_admin),
):
    """Admin only: generate structured quiz questions via Google Gemini."""
    questions = generate_quiz_questions(
        user_id=admin.id,
        subject=payload.subject.strip(),
        topic=payload.topic.strip(),
        difficulty=payload.difficulty,
        num_questions=payload.num_questions,
        num_options=payload.num_options,
        question_type=payload.question_type,
    )
    return AIQuizGenerateResponse(
        subject=payload.subject.strip(),
        topic=payload.topic.strip(),
        questions=questions,
    )


@router.get("/assistant/history")
def get_assistant_history(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Retrieve persistent AI Learning Assistant chat history for the current user."""
    res = (
        db.table("ai_chat_messages")
        .select("id, role, message, context_topic, created_at")
        .eq("student_id", current_user.id)
        .order("created_at", desc=False)
        .limit(60)
        .execute()
    )
    return {"messages": res.data or []}


@router.delete("/assistant/history")
def clear_assistant_history(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Clear the current user's AI Learning Assistant chat history."""
    db.table("ai_chat_messages").delete().eq("student_id", current_user.id).execute()
    return {"cleared": True}


@router.post("/assistant/chat", response_model=AIChatResponse)
def ai_assistant_chat(
    payload: AIChatRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
):
    """Student & Admin: ask the Gemini-powered AI Learning Assistant."""
    history_dicts = [{"role": m.role, "text": m.text} for m in payload.history]
    reply = ask_learning_assistant(
        user_id=current_user.id,
        message=payload.message,
        subject=payload.subject,
        context_question=payload.context_question,
        history=history_dicts,
    )

    # Best-effort persistence of chat messages in Supabase
    try:
        db.table("ai_chat_messages").insert(
            [
                {
                    "student_id": current_user.id,
                    "role": "user",
                    "message": payload.message.strip(),
                    "context_topic": payload.subject,
                },
                {
                    "student_id": current_user.id,
                    "role": "assistant",
                    "message": reply,
                    "context_topic": payload.subject,
                },
            ]
        ).execute()
    except Exception:
        # Do not fail chat response if history logging fails
        pass

    return AIChatResponse(reply=reply)
