"""Quiz Attempt, Answer Saving, and Result schemas."""

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class AttemptStartRequest(BaseModel):
    quiz_id: str


class SaveAnswerRequest(BaseModel):
    question_id: str
    selected_answer: Literal["A", "B", "C", "D"]


class SubmitAttemptRequest(BaseModel):
    # Optional final batch of answers in case client submits directly
    answers: Optional[Dict[str, Literal["A", "B", "C", "D"]]] = None


class AttemptOptionPublic(BaseModel):
    key: Literal["A", "B", "C", "D"]
    text: str


class AttemptQuestionPublic(BaseModel):
    """Sanitized question returned during an active attempt (NO correct_answer/explanation)."""

    question_id: str
    question_text: str
    subject: str
    difficulty: str
    marks: int
    options: List[AttemptOptionPublic]
    selected_answer: Optional[Literal["A", "B", "C", "D"]] = None


class AttemptStateResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    quiz_title: str
    quiz_description: str
    subject: str
    difficulty: str
    duration_minutes: int
    total_marks: int
    status: str
    started_at: str
    expires_at: str
    remaining_seconds: int
    questions: List[AttemptQuestionPublic]


class AnswerReviewItem(BaseModel):
    question_id: str
    question_text: str
    options: Dict[str, str]
    selected_answer: Optional[str] = None
    correct_answer: Optional[str] = None
    is_correct: Optional[bool] = None
    marks_obtained: float
    max_marks: int
    explanation: Optional[str] = None


class AttemptResultResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    quiz_title: str
    subject: str
    difficulty: str
    status: str
    score: float
    total_marks: int
    percentage: float
    passed: bool
    pass_percentage: int
    total_questions: int
    correct_count: int
    incorrect_count: int
    unanswered_count: int
    started_at: str
    submitted_at: Optional[str] = None
    duration_seconds: int
    feedback_mode: str
    review_available: bool
    answers: List[AnswerReviewItem] = Field(default_factory=list)
