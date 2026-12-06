"""API integration tests for EduQuiz Portal backend."""

from unittest.mock import patch


def test_health_endpoint(make_client):
    client = make_client(role=None)
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"


def test_unauthenticated_access_rejected(make_client):
    client = make_client(role=None)
    res = client.get("/api/quizzes")
    assert res.status_code == 401


def test_student_blocked_from_admin_endpoints(make_client):
    client = make_client(role="student")
    assert client.get("/api/questions").status_code == 403
    assert client.get("/api/users/students").status_code == 403
    assert client.get("/api/analytics/admin").status_code == 403
    assert (
        client.post(
            "/api/ai/generate-quiz",
            json={"subject": "Python", "topic": "Loops", "difficulty": "Easy", "num_questions": 3},
        ).status_code
        == 403
    )


def test_student_cannot_view_unpublished_quiz(make_client):
    client = make_client(role="student")
    list_res = client.get("/api/quizzes")
    assert list_res.status_code == 200
    titles = [q["title"] for q in list_res.json()["quizzes"]]
    assert "Python Basics Quiz" in titles
    assert "Draft SQL Quiz" not in titles

    detail_res = client.get("/api/quizzes/bbbb2222-2222-2222-2222-222222222222")
    assert detail_res.status_code == 403


def test_full_student_quiz_attempt_and_duplicate_submission_blocked(make_client):
    client = make_client(role="student")

    # 1. Start attempt
    start_res = client.post(
        "/api/attempts/start",
        json={"quiz_id": "bbbb1111-1111-1111-1111-111111111111"},
    )
    assert start_res.status_code == 201
    attempt = start_res.json()
    attempt_id = attempt["attempt_id"]
    assert len(attempt["questions"]) == 2
    for q in attempt["questions"]:
        assert "correct_answer" not in q
        assert "explanation" not in q

    # 2. Save answer for question 1 (correct = B)
    save_res = client.put(
        f"/api/attempts/{attempt_id}/answer",
        json={
            "question_id": "aaaa1111-1111-1111-1111-111111111111",
            "selected_answer": "B",
        },
    )
    assert save_res.status_code == 200
    assert save_res.json()["saved"] is True

    # 3. Submit attempt with answer for question 2 (wrong = A, correct is C)
    submit_res = client.post(
        f"/api/attempts/{attempt_id}/submit",
        json={"answers": {"aaaa2222-2222-2222-2222-222222222222": "A"}},
    )
    assert submit_res.status_code == 200
    result = submit_res.json()
    assert result["score"] == 1.0
    assert result["total_marks"] == 2
    assert result["percentage"] == 50.0
    assert result["passed"] is True
    assert result["correct_count"] == 1
    assert result["incorrect_count"] == 1
    assert result["review_available"] is True

    # 4. Duplicate submission must return 409 Conflict
    dup_res = client.post(f"/api/attempts/{attempt_id}/submit", json={})
    assert dup_res.status_code == 409

    # 5. Leaderboard reflects real submitted attempt
    lb_res = client.get("/api/leaderboard")
    assert lb_res.status_code == 200
    assert len(lb_res.json()["leaderboard"]) == 1
    assert lb_res.json()["leaderboard"][0]["average_percentage"] == 50.0


def test_admin_question_and_quiz_crud_and_analytics(make_client):
    client = make_client(role="admin")

    # Create question
    q_res = client.post(
        "/api/questions",
        json={
            "question_text": "What does SQL stand for?",
            "option_1": "Structured Query Language",
            "option_2": "Simple Query Logic",
            "option_3": "Sequential Query List",
            "option_4": "Standard Question Language",
            "correct_answer": "A",
            "explanation": "SQL stands for Structured Query Language.",
            "subject": "SQL",
            "difficulty": "Easy",
            "question_type": "mcq",
        },
    )
    assert q_res.status_code == 201
    qid = q_res.json()["question"]["id"]

    # Edit question
    edit_res = client.put(f"/api/questions/{qid}", json={"difficulty": "Medium"})
    assert edit_res.status_code == 200
    assert edit_res.json()["question"]["difficulty"] == "Medium"

    # Create quiz
    qz_res = client.post(
        "/api/quizzes",
        json={
            "title": "SQL Mastery",
            "description": "Test SQL knowledge",
            "subject": "SQL",
            "difficulty": "Medium",
            "total_marks": 10,
            "question_count": 1,
            "duration_minutes": 15,
            "is_published": True,
            "question_ids": [qid],
        },
    )
    assert qz_res.status_code == 201
    quiz_id = qz_res.json()["quiz"]["id"]
    assert qz_res.json()["quiz"]["assigned_question_count"] == 1

    # Analytics & CSV export
    ana_res = client.get("/api/analytics/admin")
    assert ana_res.status_code == 200
    assert ana_res.json()["summary"]["total_questions"] >= 3

    csv_res = client.get("/api/analytics/reports/csv")
    assert csv_res.status_code == 200
    assert "Attempt ID,Student Name" in csv_res.text

    # Delete question & quiz
    assert client.delete(f"/api/quizzes/{quiz_id}").status_code == 200
    assert client.delete(f"/api/questions/{qid}").status_code == 200


def test_ai_endpoints_mocked_and_unconfigured(make_client):
    from types import SimpleNamespace

    admin_client = make_client(role="admin")

    # Without GEMINI_API_KEY, backend returns clean 503 instead of crashing
    unconfigured_settings = SimpleNamespace(
        gemini_configured=False,
        ai_generator_rate_limit_per_min=10,
        ai_chat_rate_limit_per_min=20,
    )
    with patch("app.services.gemini_service.get_settings", return_value=unconfigured_settings):
        res_unconf = admin_client.post(
            "/api/ai/generate-quiz",
            json={"subject": "Python", "topic": "Dictionaries", "difficulty": "Easy", "num_questions": 2},
        )
        assert res_unconf.status_code == 503

    # Mocked Gemini response
    mock_questions = [
        {
            "question_text": "How do you get keys of a dict d?",
            "option_1": "d.keys()",
            "option_2": "d.getKeys()",
            "option_3": "keys(d)",
            "option_4": "d.allKeys()",
            "correct_answer": "A",
            "explanation": "dict.keys() returns a view of keys.",
            "subject": "Python",
            "difficulty": "Easy",
            "question_type": "mcq",
        }
    ]
    with patch("app.routers.ai.generate_quiz_questions", return_value=mock_questions):
        res_ok = admin_client.post(
            "/api/ai/generate-quiz",
            json={"subject": "Python", "topic": "Dictionaries", "difficulty": "Easy", "num_questions": 1},
        )
        assert res_ok.status_code == 200
        assert res_ok.json()["questions"][0]["correct_answer"] == "A"

    student_client = make_client(role="student")
    with patch("app.routers.ai.ask_learning_assistant", return_value="A Python dict stores key-value pairs."):
        chat_res = student_client.post(
            "/api/ai/assistant/chat",
            json={"message": "Explain Python dictionaries", "subject": "Python"},
        )
        assert chat_res.status_code == 200
        assert "key-value" in chat_res.json()["reply"]


def test_gemini_fallback_and_rate_limit():
    from types import SimpleNamespace
    from fastapi import HTTPException
    from app.services import gemini_service

    gemini_service._unavailable_models.clear()
    gemini_service._rate_buckets.clear()

    calls = []

    def fake_generate_content(model, contents, config):
        calls.append(model)
        if model == "gemini-2.5-flash":
            raise RuntimeError("404 NOT_FOUND: model no longer available")
        return SimpleNamespace(
            text='```json\n{"questions":[{"question_text":"What is 1+1?","option_1":"1","option_2":"2","option_3":"3","option_4":"4","correct_answer":"B","explanation":"1+1=2","difficulty":"Easy"}]}\n```'
        )

    fake_client = SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content))
    fake_settings = SimpleNamespace(
        gemini_configured=True,
        gemini_model="gemini-2.5-flash",
        gemini_api_key="test-key",
        ai_generator_rate_limit_per_min=2,
        ai_chat_rate_limit_per_min=2,
    )

    with (
        patch("app.services.gemini_service.get_settings", return_value=fake_settings),
        patch("app.services.gemini_service._get_gemini_client", return_value=fake_client),
    ):
        qs = gemini_service.generate_quiz_questions(
            user_id="rate-test-user",
            subject="Math",
            topic="Addition",
            difficulty="Easy",
            num_questions=1,
            num_options=4,
            question_type="mcq",
        )
        assert len(qs) == 1
        assert qs[0]["correct_answer"] == "B"
        assert calls == ["gemini-2.5-flash", "gemini-3.5-flash-lite"]

        # Second call skips cached unavailable model directly
        gemini_service.generate_quiz_questions(
            user_id="rate-test-user",
            subject="Math",
            topic="Addition",
            difficulty="Easy",
            num_questions=1,
            num_options=4,
            question_type="mcq",
        )
        assert calls[-1] == "gemini-3.5-flash-lite"

        # Third call within minute hits rate limit (max=2)
        try:
            gemini_service.generate_quiz_questions(
                user_id="rate-test-user",
                subject="Math",
                topic="Addition",
                difficulty="Easy",
                num_questions=1,
                num_options=4,
                question_type="mcq",
            )
            assert False, "Expected HTTPException 429"
        except HTTPException as exc:
            assert exc.status_code == 429


def test_postgrest_permission_error_preserves_cors_and_returns_503(make_client):
    from postgrest.exceptions import APIError
    from app.database import get_supabase_client
    from app.main import app

    class DeniedDB:
        def table(self, _name):
            raise APIError({"message": "permission denied for table profiles", "code": "42501"})

    client = make_client(role="student")
    app.dependency_overrides[get_supabase_client] = lambda: DeniedDB()
    res = client.get("/api/auth/me", headers={"Origin": "http://localhost:5173"})
    assert res.status_code == 503
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "005_grant_permissions.sql" in res.json()["detail"]
