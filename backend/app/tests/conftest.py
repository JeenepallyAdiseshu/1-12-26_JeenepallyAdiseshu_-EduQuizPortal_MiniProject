"""Shared fixtures and in-memory Supabase mock for API tests."""

import uuid
from copy import deepcopy
from datetime import datetime, timezone
from typing import Any, Dict, List

import pytest
from fastapi.testclient import TestClient

from app.database import get_supabase_client
from app.dependencies import AuthenticatedUser, get_current_user
from app.main import app


class _FakeResult:
    def __init__(self, data: List[Dict[str, Any]]):
        self.data = data


class _FakeQuery:
    def __init__(self, table_name: str, store: Dict[str, List[Dict[str, Any]]]):
        self.table_name = table_name
        self.store = store
        self._op = "select"
        self._payload: Any = None
        self._filters: List[Any] = []
        self._limit: int | None = None
        self._order_col: str | None = None
        self._order_desc: bool = False
        self._on_conflict: str | None = None

    def select(self, *_args):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def upsert(self, payload, on_conflict=None):
        self._op = "upsert"
        self._payload = payload
        self._on_conflict = on_conflict
        return self

    def delete(self):
        self._op = "delete"
        return self

    def eq(self, col, val):
        self._filters.append(lambda row: row.get(col) == val)
        return self

    def in_(self, col, vals):
        allowed = set(vals)
        self._filters.append(lambda row: row.get(col) in allowed)
        return self

    def order(self, col, desc=False):
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, n: int):
        self._limit = n
        return self

    def _matches(self, row: Dict[str, Any]) -> bool:
        return all(fn(row) for fn in self._filters)

    def execute(self):
        rows = self.store.setdefault(self.table_name, [])
        now_iso = datetime.now(timezone.utc).isoformat()

        if self._op == "select":
            matched = [deepcopy(r) for r in rows if self._matches(r)]
            if self._order_col:
                matched.sort(
                    key=lambda r: str(r.get(self._order_col) or ""),
                    reverse=self._order_desc,
                )
            if self._limit is not None:
                matched = matched[: self._limit]
            return _FakeResult(matched)

        if self._op == "insert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            created = []
            for item in items:
                row = deepcopy(item)
                row.setdefault("id", str(uuid.uuid4()))
                row.setdefault("created_at", now_iso)
                row.setdefault("updated_at", now_iso)
                if self.table_name == "attempts":
                    row.setdefault("started_at", now_iso)
                    row.setdefault("score", 0)
                    row.setdefault("percentage", 0)
                rows.append(row)
                created.append(deepcopy(row))
            return _FakeResult(created)

        if self._op == "update":
            updated = []
            for row in rows:
                if self._matches(row):
                    row.update(deepcopy(self._payload))
                    row["updated_at"] = now_iso
                    updated.append(deepcopy(row))
            return _FakeResult(updated)

        if self._op == "upsert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            conflict_cols = [
                c.strip() for c in (self._on_conflict or "id").split(",") if c.strip()
            ]
            out = []
            for item in items:
                existing = next(
                    (
                        r
                        for r in rows
                        if all(r.get(c) == item.get(c) for c in conflict_cols)
                    ),
                    None,
                )
                if existing is not None:
                    existing.update(deepcopy(item))
                    existing["updated_at"] = now_iso
                    out.append(deepcopy(existing))
                else:
                    row = deepcopy(item)
                    row.setdefault("id", str(uuid.uuid4()))
                    row.setdefault("created_at", now_iso)
                    rows.append(row)
                    out.append(deepcopy(row))
            return _FakeResult(out)

        if self._op == "delete":
            remaining = [r for r in rows if not self._matches(r)]
            deleted = [deepcopy(r) for r in rows if self._matches(r)]
            self.store[self.table_name] = remaining
            return _FakeResult(deleted)

        return _FakeResult([])


class FakeSupabaseClient:
    """Minimal in-memory Supabase table store for fast deterministic testing."""

    def __init__(self, initial_data: Dict[str, List[Dict[str, Any]]]):
        self.store = deepcopy(initial_data)

    def table(self, name: str) -> _FakeQuery:
        return _FakeQuery(name, self.store)


@pytest.fixture
def seed_store() -> Dict[str, List[Dict[str, Any]]]:
    admin_id = "11111111-1111-1111-1111-111111111111"
    student_id = "22222222-2222-2222-2222-222222222222"
    q1_id = "aaaa1111-1111-1111-1111-111111111111"
    q2_id = "aaaa2222-2222-2222-2222-222222222222"
    quiz_id = "bbbb1111-1111-1111-1111-111111111111"
    draft_quiz_id = "bbbb2222-2222-2222-2222-222222222222"

    return {
        "profiles": [
            {
                "id": admin_id,
                "full_name": "Admin User",
                "email": "admin@eduquiz.com",
                "role": "admin",
                "created_at": "2026-01-01T00:00:00Z",
            },
            {
                "id": student_id,
                "full_name": "Aarav Student",
                "email": "student@eduquiz.com",
                "role": "student",
                "created_at": "2026-01-02T00:00:00Z",
            },
        ],
        "subjects": [
            {"id": "sub-1", "name": "Python", "slug": "python", "short_code": "Py", "description": ""},
            {"id": "sub-2", "name": "SQL", "slug": "sql", "short_code": "DB", "description": ""},
        ],
        "questions": [
            {
                "id": q1_id,
                "question_text": "Which keyword defines a function in Python?",
                "option_1": "func",
                "option_2": "def",
                "option_3": "function",
                "option_4": "define",
                "correct_answer": "B",
                "explanation": "def defines functions in Python.",
                "subject": "Python",
                "difficulty": "Easy",
                "question_type": "mcq",
                "created_by": admin_id,
                "created_at": "2026-01-03T00:00:00Z",
            },
            {
                "id": q2_id,
                "question_text": "Which Python type is immutable?",
                "option_1": "list",
                "option_2": "dict",
                "option_3": "tuple",
                "option_4": "set",
                "correct_answer": "C",
                "explanation": "Tuples are immutable.",
                "subject": "Python",
                "difficulty": "Easy",
                "question_type": "mcq",
                "created_by": admin_id,
                "created_at": "2026-01-03T00:00:00Z",
            },
        ],
        "quizzes": [
            {
                "id": quiz_id,
                "title": "Python Basics Quiz",
                "description": "Core Python fundamentals",
                "subject": "Python",
                "difficulty": "Beginner",
                "total_marks": 2,
                "question_count": 2,
                "duration_minutes": 10,
                "is_published": True,
                "feedback_mode": "immediate",
                "shuffle_questions": False,
                "shuffle_options": False,
                "pass_percentage": 50,
                "created_by": admin_id,
                "created_at": "2026-01-04T00:00:00Z",
            },
            {
                "id": draft_quiz_id,
                "title": "Draft SQL Quiz",
                "description": "Unpublished quiz",
                "subject": "SQL",
                "difficulty": "Intermediate",
                "total_marks": 5,
                "question_count": 5,
                "duration_minutes": 10,
                "is_published": False,
                "feedback_mode": "immediate",
                "shuffle_questions": True,
                "shuffle_options": True,
                "pass_percentage": 60,
                "created_by": admin_id,
                "created_at": "2026-01-05T00:00:00Z",
            },
        ],
        "quiz_questions": [
            {"id": "qq-1", "quiz_id": quiz_id, "question_id": q1_id, "marks": 1, "question_order": 1},
            {"id": "qq-2", "quiz_id": quiz_id, "question_id": q2_id, "marks": 1, "question_order": 2},
        ],
        "attempts": [],
        "answers": [],
        "reports": [],
        "ai_chat_messages": [],
    }


@pytest.fixture
def fake_db(seed_store):
    return FakeSupabaseClient(seed_store)


@pytest.fixture
def make_client(fake_db):
    def _factory(role: str | None = "student"):
        app.dependency_overrides[get_supabase_client] = lambda: fake_db
        if role == "admin":
            app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
                id="11111111-1111-1111-1111-111111111111",
                email="admin@eduquiz.com",
                full_name="Admin User",
                role="admin",
            )
        elif role == "student":
            app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
                id="22222222-2222-2222-2222-222222222222",
                email="student@eduquiz.com",
                full_name="Aarav Student",
                role="student",
            )
        else:
            app.dependency_overrides.pop(get_current_user, None)
        return TestClient(app)

    yield _factory
    app.dependency_overrides.clear()
