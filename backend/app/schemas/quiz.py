"""Quiz Management schemas."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field


QuizDifficulty = Literal[
    "Easy", "Medium", "Hard", "Mixed", "Beginner", "Intermediate", "Advanced"
]
FeedbackMode = Literal["immediate", "score_only", "after_publish"]


class QuizQuestionAssignment(BaseModel):
    question_id: str
    marks: int = Field(default=1, ge=1, le=100)
    question_order: int = Field(default=1, ge=1)


class QuizCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: Optional[str] = Field(default="", max_length=1500)
    subject: str = Field(..., min_length=2, max_length=80)
    difficulty: QuizDifficulty = "Medium"
    total_marks: int = Field(default=10, ge=1, le=1000)
    question_count: int = Field(default=5, ge=1, le=200)
    duration_minutes: int = Field(default=10, ge=1, le=180)
    is_published: bool = False
    feedback_mode: FeedbackMode = "immediate"
    shuffle_questions: bool = True
    shuffle_options: bool = True
    pass_percentage: int = Field(default=60, ge=0, le=100)
    question_ids: Optional[List[str]] = None
    auto_select_questions: bool = True


class QuizUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1500)
    subject: Optional[str] = Field(default=None, min_length=2, max_length=80)
    difficulty: Optional[QuizDifficulty] = None
    total_marks: Optional[int] = Field(default=None, ge=1, le=1000)
    question_count: Optional[int] = Field(default=None, ge=1, le=200)
    duration_minutes: Optional[int] = Field(default=None, ge=1, le=180)
    is_published: Optional[bool] = None
    feedback_mode: Optional[FeedbackMode] = None
    shuffle_questions: Optional[bool] = None
    shuffle_options: Optional[bool] = None
    pass_percentage: Optional[int] = Field(default=None, ge=0, le=100)


class QuizQuestionsUpdate(BaseModel):
    items: List[QuizQuestionAssignment] = Field(..., min_length=0, max_length=200)


class QuizPublishToggle(BaseModel):
    is_published: bool
