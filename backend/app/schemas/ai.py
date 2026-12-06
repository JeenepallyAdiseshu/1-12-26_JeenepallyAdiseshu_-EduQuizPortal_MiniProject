"""AI Quiz Generator and AI Learning Assistant schemas."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class AIQuizGenerateRequest(BaseModel):
    subject: str = Field(..., min_length=2, max_length=80)
    topic: str = Field(..., min_length=2, max_length=200)
    difficulty: Literal["Easy", "Medium", "Hard", "Mixed"] = "Medium"
    num_questions: int = Field(default=5, ge=1, le=20)
    num_options: int = Field(default=4, ge=2, le=4)
    question_type: Literal["mcq", "true_false"] = "mcq"


class AIGeneratedQuestion(BaseModel):
    question_text: str
    option_1: str
    option_2: str
    option_3: Optional[str] = None
    option_4: Optional[str] = None
    correct_answer: Literal["A", "B", "C", "D"]
    explanation: str
    subject: str
    difficulty: Literal["Easy", "Medium", "Hard"]
    question_type: Literal["mcq", "true_false"] = "mcq"


class AIQuizGenerateResponse(BaseModel):
    subject: str
    topic: str
    questions: List[AIGeneratedQuestion]
    disclaimer: str = (
        "AI-generated questions should be reviewed by an instructor before publishing."
    )


class AIChatMessageInput(BaseModel):
    role: Literal["user", "assistant"]
    text: str


class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    subject: Optional[str] = Field(default=None, max_length=80)
    context_question: Optional[str] = Field(default=None, max_length=1000)
    history: List[AIChatMessageInput] = Field(default_factory=list, max_length=20)


class AIChatResponse(BaseModel):
    reply: str
    disclaimer: str = (
        "AI responses are for learning guidance and may occasionally contain inaccuracies. Always verify with official course material."
    )
