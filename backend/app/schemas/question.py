"""Question Bank schemas with strict validation."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


DifficultyLevel = Literal["Easy", "Medium", "Hard"]
AnswerLetter = Literal["A", "B", "C", "D"]


class QuestionBase(BaseModel):
    question_text: str = Field(..., min_length=5, max_length=2000)
    option_1: str = Field(..., min_length=1, max_length=500)
    option_2: str = Field(..., min_length=1, max_length=500)
    option_3: Optional[str] = Field(default=None, max_length=500)
    option_4: Optional[str] = Field(default=None, max_length=500)
    correct_answer: AnswerLetter
    explanation: Optional[str] = Field(default="", max_length=2000)
    subject: str = Field(..., min_length=2, max_length=80)
    difficulty: DifficultyLevel = "Easy"
    question_type: Literal["mcq", "true_false"] = "mcq"

    @model_validator(mode="after")
    def validate_options(self) -> "QuestionBase":
        options_map = {
            "A": self.option_1,
            "B": self.option_2,
            "C": self.option_3,
            "D": self.option_4,
        }
        chosen = options_map.get(self.correct_answer)
        if not chosen or not str(chosen).strip():
            raise ValueError(
                f"correct_answer '{self.correct_answer}' must reference a non-empty option."
            )
        if self.question_type == "mcq" and (
            not self.option_3 or not self.option_3.strip() or not self.option_4 or not self.option_4.strip()
        ):
            raise ValueError("Multiple-choice questions require all 4 options.")
        return self


class QuestionCreate(QuestionBase):
    pass


class QuestionBulkCreate(BaseModel):
    questions: List[QuestionCreate] = Field(..., min_length=1, max_length=50)


class QuestionUpdate(BaseModel):
    question_text: Optional[str] = Field(default=None, min_length=5, max_length=2000)
    option_1: Optional[str] = Field(default=None, min_length=1, max_length=500)
    option_2: Optional[str] = Field(default=None, min_length=1, max_length=500)
    option_3: Optional[str] = Field(default=None, max_length=500)
    option_4: Optional[str] = Field(default=None, max_length=500)
    correct_answer: Optional[AnswerLetter] = None
    explanation: Optional[str] = Field(default=None, max_length=2000)
    subject: Optional[str] = Field(default=None, min_length=2, max_length=80)
    difficulty: Optional[DifficultyLevel] = None
    question_type: Optional[Literal["mcq", "true_false"]] = None


class QuestionResponse(BaseModel):
    id: str
    question_text: str
    option_1: str
    option_2: str
    option_3: Optional[str] = None
    option_4: Optional[str] = None
    correct_answer: str
    explanation: Optional[str] = ""
    subject: str
    difficulty: str
    question_type: str = "mcq"
    created_by: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
