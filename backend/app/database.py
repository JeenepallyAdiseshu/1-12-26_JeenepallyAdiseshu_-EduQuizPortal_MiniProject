"""Supabase client initialization and health helpers."""

from functools import lru_cache
from typing import Optional

from fastapi import HTTPException, status
from supabase import Client, create_client

from app.config import get_settings


@lru_cache
def _create_admin_client(url: str, key: str) -> Client:
    return create_client(url, key)


def get_supabase_client() -> Client:
    """Return a Supabase client authenticated with the backend service role key.

    Raises HTTP 503 if Supabase credentials are not configured yet.
    """
    settings = get_settings()
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Supabase database is not configured on the backend. "
                "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env."
            ),
        )
    return _create_admin_client(
        settings.supabase_url.strip(),
        settings.supabase_service_role_key.strip(),
    )


def get_supabase_optional() -> Optional[Client]:
    """Return Supabase client if configured, otherwise None (for health checks)."""
    settings = get_settings()
    if not settings.supabase_configured:
        return None
    return _create_admin_client(
        settings.supabase_url.strip(),
        settings.supabase_service_role_key.strip(),
    )
