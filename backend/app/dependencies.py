"""Authentication, JWT verification, and role-based access dependencies."""

from dataclasses import dataclass
from functools import lru_cache
from typing import Any, Dict, Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from supabase import Client

from app.config import Settings, get_settings
from app.database import get_supabase_client

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthenticatedUser:
    """Verified user context derived from Supabase Auth JWT + profiles table."""

    id: str
    email: str
    full_name: str
    role: str
    avatar_url: Optional[str] = None


@lru_cache
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, cache_keys=True)


def _decode_supabase_jwt(token: str, settings: Settings) -> Dict[str, Any]:
    """Verify a Supabase Auth access token using JWKS or HS256 JWT secret."""
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token header.",
        ) from exc

    alg = header.get("alg", "HS256")

    # 1. Try symmetric HS256 if secret is configured and token uses HS*
    if alg.startswith("HS") and settings.supabase_jwt_secret.strip():
        try:
            return jwt.decode(
                token,
                settings.supabase_jwt_secret.strip(),
                algorithms=[alg],
                audience="authenticated",
            )
        except jwt.ExpiredSignatureError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired. Please sign in again.",
            ) from exc
        except jwt.PyJWTError:
            # Fall through to Supabase auth.get_user verification if secret mismatches
            pass

    # 2. Try asymmetric JWKS (ES256 / RS256 used by newer Supabase projects)
    if alg in {"ES256", "RS256", "EdDSA"} and settings.supabase_url.strip():
        jwks_url = f"{settings.supabase_url.strip().rstrip('/')}/auth/v1/.well-known/jwks.json"
        try:
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
            )
        except jwt.ExpiredSignatureError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired. Please sign in again.",
            ) from exc
        except jwt.PyJWTError:
            # Fall through to Supabase auth.get_user verification below
            pass

    return {}


def _verify_with_supabase_auth(token: str, db: Client) -> Dict[str, Any]:
    """Fallback token verification via Supabase Auth API."""
    try:
        user_resp = db.auth.get_user(token)
        if user_resp and user_resp.user:
            user = user_resp.user
            return {
                "sub": user.id,
                "email": user.email or "",
                "user_metadata": user.user_metadata or {},
            }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate Supabase session token.",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
    )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Client = Depends(get_supabase_client),
) -> AuthenticatedUser:
    """Validate Bearer JWT and load authoritative user profile and role from database."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials are required.",
        )

    token = credentials.credentials.strip()
    claims = _decode_supabase_jwt(token, settings)
    if not claims or not claims.get("sub"):
        claims = _verify_with_supabase_auth(token, db)

    user_id = str(claims["sub"])
    email = str(claims.get("email") or "")

    # Always resolve role from database profiles table, never from client headers
    res = db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    rows = res.data or []

    if not rows:
        # Auto-provision student profile if Auth user exists without a profile row
        meta = claims.get("user_metadata") or {}
        derived_name = (
            str(meta.get("full_name") or "").strip()
            or email.split("@")[0].replace(".", " ").replace("_", " ").title()
            or "Student"
        )
        insert_res = (
            db.table("profiles")
            .upsert(
                {
                    "id": user_id,
                    "full_name": derived_name,
                    "email": email,
                    "role": "student",
                },
                on_conflict="id",
            )
            .execute()
        )
        rows = insert_res.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to load user profile.",
            )

    profile = rows[0]
    return AuthenticatedUser(
        id=str(profile["id"]),
        email=str(profile.get("email") or email),
        full_name=str(profile.get("full_name") or "Student"),
        role=str(profile.get("role") or "student").lower(),
        avatar_url=profile.get("avatar_url"),
    )


def require_admin(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Allow access only to verified administrators."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required for this action.",
        )
    return current_user


def require_student(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Allow access only to students (or block non-students where strictly student-only)."""
    if current_user.role not in {"student", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Valid student account is required.",
        )
    return current_user
