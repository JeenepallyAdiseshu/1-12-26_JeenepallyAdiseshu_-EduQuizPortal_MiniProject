"""Analytics and Report schemas."""

from typing import Optional

from pydantic import BaseModel, Field


class ReportCreateRequest(BaseModel):
    quiz_id: Optional[str] = None
    title: str = Field(default="Assessment Performance Report", min_length=3, max_length=200)
    summary: Optional[str] = Field(default="", max_length=1000)
