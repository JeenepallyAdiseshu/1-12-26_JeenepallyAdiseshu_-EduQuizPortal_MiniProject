"""Google Gemini AI integration for Quiz Generation and Student Learning Assistant."""

import json
import re
import time
from collections import defaultdict, deque
from typing import Deque, Dict, List, Literal, Optional

from fastapi import HTTPException, status
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.config import get_settings

FALLBACK_GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-latest",
]

# Per-request timeout (ms) and 1 attempt per model so fallback switches immediately on 503/404
GEMINI_HTTP_TIMEOUT_MS = 25_000


class _GeminiQuestionItem(BaseModel):
    question_text: str
    option_1: str
    option_2: str
    option_3: Optional[str] = None
    option_4: Optional[str] = None
    correct_answer: Literal["A", "B", "C", "D"]
    explanation: str
    difficulty: Literal["Easy", "Medium", "Hard"]


class _GeminiQuizPayload(BaseModel):
    questions: List[_GeminiQuestionItem] = Field(..., min_length=1)


# Simple in-memory per-user sliding window rate limiter & retired-model cache
_rate_buckets: Dict[str, Deque[float]] = defaultdict(deque)
_unavailable_models: set[str] = set()


def enforce_rate_limit(bucket_key: str, max_per_minute: int) -> None:
    """Enforce a per-user sliding window rate limit (requests per 60 seconds)."""
    now = time.monotonic()
    window = _rate_buckets[bucket_key]
    while window and (now - window[0]) > 60.0:
        window.popleft()
    if len(window) >= max_per_minute:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many AI requests. Please wait a minute before trying again.",
        )
    window.append(now)


def _get_gemini_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gemini API key is not configured on the backend. "
                "Set GEMINI_API_KEY in backend/.env to enable AI features."
            ),
        )
    return genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(
            timeout=GEMINI_HTTP_TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


def _candidate_models(configured_model: str) -> List[str]:
    """Return ordered list of models to try, prioritizing fast active models on fallback."""
    primary = (configured_model or "").strip()
    candidates: List[str] = []
    if primary and primary not in _unavailable_models:
        candidates.append(primary)
    for fallback in FALLBACK_GEMINI_MODELS:
        if fallback not in candidates and fallback not in _unavailable_models:
            candidates.append(fallback)
    return candidates or list(FALLBACK_GEMINI_MODELS)


def _is_model_permanently_unavailable(exc: Exception) -> bool:
    msg = str(exc).lower()
    return (
        "404" in msg
        or "not_found" in msg
        or "no longer available" in msg
        or "not found for api version" in msg
    )


def _is_transient_or_fallback_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return (
        "503" in msg
        or "unavailable" in msg
        or "high demand" in msg
        or "overloaded" in msg
        or "429" in msg
        or "resource_exhausted" in msg
        or "timeout" in msg
        or "timed out" in msg
        or "deadline" in msg
    )


def _raise_mapped_gemini_error(exc: Exception, context_label: str) -> None:
    msg = str(exc)
    lower = msg.lower()
    if "401" in lower or "403" in lower or "api_key_invalid" in lower or "permission_denied" in lower:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in backend/.env.",
        ) from exc
    if "429" in lower or "resource_exhausted" in lower or "quota" in lower:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Gemini API rate limit or quota reached. Please wait a minute and try again.",
        ) from exc
    if "timeout" in lower or "timed out" in lower or "deadline" in lower:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail=f"{context_label} timed out while waiting for Gemini AI. Please retry or reduce question count.",
        ) from exc
    if "503" in lower or "unavailable" in lower or "high demand" in lower:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini AI servers are temporarily experiencing high demand. Please try again shortly.",
        ) from exc
    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"{context_label} failed: {msg[:180]}",
    ) from exc


def _generate_with_fallback(
    client: genai.Client,
    configured_model: str,
    contents,
    config: types.GenerateContentConfig,
):
    """Call Gemini generate_content, failing fast on 404/503/429/timeout to try the next healthy model."""
    last_exc: Optional[Exception] = None
    for model_name in _candidate_models(configured_model):
        try:
            return client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            last_exc = exc
            if _is_model_permanently_unavailable(exc):
                _unavailable_models.add(model_name)
                continue
            if _is_transient_or_fallback_error(exc):
                continue
            raise
    if last_exc is not None:
        raise last_exc
    raise RuntimeError("No Gemini models configured.")


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def generate_quiz_questions(
    user_id: str,
    subject: str,
    topic: str,
    difficulty: str,
    num_questions: int,
    num_options: int,
    question_type: str,
) -> List[Dict]:
    """Call Google Gemini API with structured JSON output to generate validated quiz questions."""
    settings = get_settings()
    enforce_rate_limit(f"gen:{user_id}", settings.ai_generator_rate_limit_per_min)
    client = _get_gemini_client()

    effective_options = 2 if question_type == "true_false" else max(2, min(4, num_options))
    q_style = (
        "True/False questions where option_1 is 'True', option_2 is 'False', option_3 is null, option_4 is null, and correct_answer is 'A' or 'B'."
        if question_type == "true_false"
        else f"Multiple-choice questions with {effective_options} distinct, plausible options (populate option_1..option_{effective_options}, set unused options to null)."
    )

    prompt = (
        f"You are an expert computer science and academic assessment author.\n"
        f"Generate exactly {num_questions} accurate, clear, non-ambiguous {q_style}\n"
        f"Subject: {subject}\n"
        f"Topic: {topic}\n"
        f"Target Difficulty: {difficulty} (if 'Mixed', vary across Easy, Medium, and Hard).\n"
        f"Requirements:\n"
        f"- correct_answer must be the letter ('A', 'B', 'C', or 'D') matching the right option.\n"
        f"- explanation must clearly explain in 1-2 concise sentences why the answer is correct.\n"
        f"- Avoid trick wording and ensure technical accuracy."
    )

    try:
        response = _generate_with_fallback(
            client=client,
            configured_model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=_GeminiQuizPayload.model_json_schema(),
                temperature=0.4,
            ),
        )
    except Exception as exc:
        _raise_mapped_gemini_error(exc, "Gemini AI question generation")

    raw_text = _strip_json_fences(response.text or "")
    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI returned an empty response. Please try again.",
        )

    try:
        parsed = _GeminiQuizPayload.model_validate(json.loads(raw_text))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI returned an invalid question structure. Please retry.",
        ) from exc

    validated: List[Dict] = []
    for item in parsed.questions[:num_questions]:
        opt1 = item.option_1.strip()
        opt2 = item.option_2.strip()
        opt3 = item.option_3.strip() if item.option_3 else None
        opt4 = item.option_4.strip() if item.option_4 else None

        if question_type == "true_false":
            opt1, opt2, opt3, opt4 = "True", "False", None, None
            correct = "A" if item.correct_answer == "A" else "B"
        else:
            if effective_options < 4:
                opt4 = None
            if effective_options < 3:
                opt3 = None
            if effective_options >= 3 and not opt3:
                opt3 = "None of the above"
            if effective_options == 4 and not opt4:
                opt4 = "All of the above"
            valid_letters = ["A", "B", "C", "D"][:effective_options]
            correct = item.correct_answer if item.correct_answer in valid_letters else "A"

        validated.append(
            {
                "question_text": item.question_text.strip(),
                "option_1": opt1,
                "option_2": opt2,
                "option_3": opt3,
                "option_4": opt4,
                "correct_answer": correct,
                "explanation": item.explanation.strip(),
                "subject": subject,
                "difficulty": item.difficulty,
                "question_type": question_type,
            }
        )

    return validated


def ask_learning_assistant(
    user_id: str,
    message: str,
    subject: Optional[str] = None,
    context_question: Optional[str] = None,
    history: Optional[List[Dict[str, str]]] = None,
) -> str:
    """Call Google Gemini API to answer a student's learning question in clear, friendly language."""
    settings = get_settings()
    enforce_rate_limit(f"chat:{user_id}", settings.ai_chat_rate_limit_per_min)
    client = _get_gemini_client()

    system_instruction = (
        "You are EduQuiz AI Learning Assistant, a patient, encouraging, beginner-friendly tutor "
        "for programming, SQL, AI/ML, and Computer Science students. "
        "Explain concepts step-by-step using clear plain language, short practical code or real-world examples, "
        "and helpful study tips. When a student asks about a quiz question they missed, explain why the right "
        "answer works and why common misconceptions happen. Keep answers focused, accurate, and easy to scan."
    )

    contents: List[types.Content] = []
    # Ensure conversation history begins with a user turn (skip leading welcome assistant messages)
    trimmed_history = list((history or [])[-12:])
    while trimmed_history and trimmed_history[0].get("role") != "user":
        trimmed_history.pop(0)

    for turn in trimmed_history:
        role = "user" if turn.get("role") == "user" else "model"
        text = str(turn.get("text") or "").strip()
        if text:
            contents.append(
                types.Content(role=role, parts=[types.Part.from_text(text=text)])
            )

    user_parts = []
    if subject:
        user_parts.append(f"[Subject: {subject}]")
    if context_question:
        user_parts.append(f"[Quiz Question Context: {context_question}]")
    user_parts.append(message.strip())

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text="\n".join(user_parts))],
        )
    )

    try:
        response = _generate_with_fallback(
            client=client,
            configured_model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.6,
                max_output_tokens=2048,
            ),
        )
    except Exception as exc:
        _raise_mapped_gemini_error(exc, "Gemini AI Assistant")

    reply = (response.text or "").strip()
    if not reply:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI Assistant returned an empty response. Please rephrase your question.",
        )
    return reply
