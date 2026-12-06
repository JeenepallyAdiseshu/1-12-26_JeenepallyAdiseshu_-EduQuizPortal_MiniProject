"""Unit tests for pure scoring, randomization, and timer services."""

import random
from datetime import datetime, timedelta, timezone

from app.services.scoring_service import (
    build_question_snapshot,
    build_review_items,
    compute_timing,
    evaluate_attempt,
    sanitize_questions_for_student,
)


def test_snapshot_and_sanitization_hide_answers():
    quiz_questions = [
        {
            "marks": 2,
            "question": {
                "id": "q1",
                "question_text": "What is 2+2?",
                "option_1": "3",
                "option_2": "4",
                "option_3": "5",
                "option_4": "6",
                "correct_answer": "B",
                "explanation": "Basic arithmetic",
                "subject": "Math",
                "difficulty": "Easy",
            },
        }
    ]
    snapshot = build_question_snapshot(
        quiz_questions,
        shuffle_questions=True,
        shuffle_options=True,
        rng=random.Random(42),
    )
    assert len(snapshot) == 1
    assert set(snapshot[0]["option_keys"]) == {"A", "B", "C", "D"}

    sanitized = sanitize_questions_for_student(
        snapshot,
        {"q1": quiz_questions[0]["question"]},
        {"q1": "B"},
    )
    assert len(sanitized) == 1
    assert "correct_answer" not in sanitized[0]
    assert "explanation" not in sanitized[0]
    assert sanitized[0]["selected_answer"] == "B"


def test_evaluate_attempt_scoring_and_pass_fail():
    snapshot = [
        {"question_id": "q1", "marks": 2, "option_keys": ["A", "B", "C", "D"]},
        {"question_id": "q2", "marks": 3, "option_keys": ["A", "B", "C", "D"]},
        {"question_id": "q3", "marks": 5, "option_keys": ["A", "B", "C", "D"]},
    ]
    q_map = {
        "q1": {"id": "q1", "correct_answer": "A"},
        "q2": {"id": "q2", "correct_answer": "C"},
        "q3": {"id": "q3", "correct_answer": "D"},
    }
    submitted = {"q1": "A", "q2": "B"}  # q1 correct (2), q2 wrong (0), q3 unanswered (0)

    result = evaluate_attempt(snapshot, q_map, submitted, pass_percentage=50)
    assert result["score"] == 2.0
    assert result["total_marks"] == 10
    assert result["percentage"] == 20.0
    assert result["passed"] is False
    assert result["correct_count"] == 1
    assert result["incorrect_count"] == 1
    assert result["unanswered_count"] == 1


def test_compute_timing_grace_period():
    started = datetime(2026, 12, 1, 10, 0, 0, tzinfo=timezone.utc)
    _, remaining_ok, expired_ok = compute_timing(
        started.isoformat(), duration_minutes=10, now=started + timedelta(minutes=5)
    )
    assert remaining_ok == 300
    assert expired_ok is False

    _, remaining_grace, expired_grace = compute_timing(
        started.isoformat(), duration_minutes=10, now=started + timedelta(minutes=10, seconds=10)
    )
    assert remaining_grace == 0
    assert expired_grace is False

    _, _, expired_late = compute_timing(
        started.isoformat(), duration_minutes=10, now=started + timedelta(minutes=11)
    )
    assert expired_late is True


def test_build_review_items_respects_feedback_mode():
    snapshot = [{"question_id": "q1", "marks": 1}]
    q_map = {
        "q1": {
            "id": "q1",
            "question_text": "Q?",
            "option_1": "Yes",
            "option_2": "No",
            "correct_answer": "A",
            "explanation": "Because yes.",
        }
    }
    ans_map = {"q1": {"selected_answer": "B", "is_correct": False, "marks_obtained": 0}}

    hidden = build_review_items(snapshot, q_map, ans_map, include_solutions=False)
    assert hidden[0]["correct_answer"] is None
    assert hidden[0]["explanation"] is None

    shown = build_review_items(snapshot, q_map, ans_map, include_solutions=True)
    assert shown[0]["correct_answer"] == "A"
    assert shown[0]["explanation"] == "Because yes."
