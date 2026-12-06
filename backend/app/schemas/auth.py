"""Authentication and profile schemas."""

from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


class ProfileResponse(BaseModel):
    id: str
    full_name: str
    email: str
    role: Literal["admin", "student"]
    avatar_url: Optional[str] = None
    created_at: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    avatar_url: Optional[str] = Field(default=None, max_length=500)


class SubjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    short_code: str = Field(default="Q", min_length=1, max_length=4)
    description: Optional[str] = Field(default="", max_length=400)


class SubjectResponse(BaseModel):
    id: str
    name: str
    slug: str
    short_code: str
    description: Optional[str] = ""
