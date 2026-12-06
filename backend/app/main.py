"""EduQuiz Portal FastAPI application entrypoint."""

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError

from app.config import get_settings
from app.database import get_supabase_optional
from app.routers import (
    ai,
    analytics,
    attempts,
    auth,
    leaderboard,
    questions,
    quizzes,
    results,
    users,
)

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description=(
        "REST API for EduQuiz Portal — AI-Powered Smart Assessment Platform "
        "with Supabase PostgreSQL, Role-Based Access Control, and Google Gemini AI."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(APIError)
async def postgrest_error_handler(_request: Request, exc: APIError):
    """Return structured JSON (inside CORS middleware) when Supabase PostgREST raises APIError."""
    code = getattr(exc, "code", None)
    message = getattr(exc, "message", str(exc))
    if code == "42501" or "permission denied" in str(message).lower():
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "detail": (
                    "Supabase table permissions are missing (42501). "
                    "Run database/005_grant_permissions.sql in your Supabase SQL Editor."
                )
            },
        )
    return JSONResponse(
        status_code=status.HTTP_502_BAD_GATEWAY,
        content={"detail": f"Database error: {message}"},
    )


@app.exception_handler(Exception)
async def unhandled_error_handler(_request: Request, _exc: Exception):
    """Ensure unexpected errors return JSON inside CORS middleware instead of opaque Network Error."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected server error occurred."},
    )

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(questions.router)
app.include_router(quizzes.router)
app.include_router(attempts.router)
app.include_router(results.router)
app.include_router(leaderboard.router)
app.include_router(analytics.router)
app.include_router(ai.router)


@app.get("/", tags=["Health"])
def root():
    """Root endpoint confirming API availability."""
    return {
        "name": settings.app_name,
        "status": "online",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
def health_check():
    """Health check endpoint for Render and monitoring."""
    db_status = "not_configured"
    client = get_supabase_optional()
    if client is not None:
        try:
            client.table("subjects").select("id").limit(1).execute()
            db_status = "connected"
        except Exception:
            db_status = "error"

    return {
        "status": "ok",
        "environment": settings.environment,
        "supabase_configured": settings.supabase_configured,
        "database_status": db_status,
        "gemini_configured": settings.gemini_configured,
    }
