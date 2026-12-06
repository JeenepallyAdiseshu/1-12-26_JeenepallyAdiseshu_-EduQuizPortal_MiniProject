# EduQuiz Portal — AI-Powered Smart Assessment Platform

EduQuiz Portal is a full-stack online examination and learning platform designed for students, teachers, and administrators. It combines **React + Vite**, **FastAPI**, **Supabase (PostgreSQL + Authentication + Row Level Security)**, and **Google Gemini AI** to deliver secure timed quizzes, automated server-side evaluation, real-time analytics, and AI-assisted study and quiz authoring.

---

## 1. Key Features

### Public & Authentication

- Professional product landing page (**Home, About, Features, How It Works, Benefits, Contact**).
- **Supabase Authentication** with Student Registration, separate Student/Admin login portals, Forgot Password, and Password Reset (`/reset-password`).
- Strict role verification on backend and database: public registration always creates a `student` account; admin privileges cannot be self-assigned.

### Admin Workspace

- **Admin Dashboard**: Real-time database counts for students, quizzes, questions, attempts, average scores, and recent activity.
- **Question Bank CRUD**: Add, edit, delete, search, and filter questions by subject and difficulty across Python, Java, SQL, Artificial Intelligence, Machine Learning, Computer Science, and custom subjects.
- **Quiz Management**: Create, edit, delete, publish/unpublish quizzes, configure duration, total marks, pass threshold, feedback mode, randomization flags, and assign exact questions from the Question Bank.
- **Student Management**: Search registered students and inspect each student's profile, attempt history, and scores.
- **Analytics & Reports**: Interactive Recharts dashboards (subject-wise, quiz-wise, difficulty-wise, pass/fail breakdown, performance trends), report snapshots, CSV export, and printable PDF reports.
- **AI Quiz Generator (Gemini)**: Generate structured MCQ and True/False questions by subject, topic, difficulty, and count; review/edit/remove drafts; save to Question Bank or publish directly as a quiz.

### Student Workspace

- **Student Dashboard**: Personalized overview, real stats (available quizzes, completed quizzes, average score, leaderboard rank), recommended quizzes, and recent results.
- **Explore Quizzes**: Search and filter published quizzes by subject and difficulty.
- **Timed Quiz Interface**: One question at a time, question navigation palette, answered/unanswered indicators, auto-save answers, randomized question & option ordering, live countdown timer with automatic submission, and duplicate submission prevention.
- **Results & Review**: Score ring, marks/percentage, completion duration, pass/fail badge, subject-wise charts, and answer explanations (based on quiz feedback settings).
- **Leaderboard**: Real database rankings across all students with subject filter.
- **AI Learning Assistant (Gemini)**: Conversational study tutor with persistent chat history, subject context, quick study prompts, and direct "explain missed question" links from quiz results.

---

## 2. Technology Stack

| Layer                     | Technology                                                                    |
| ------------------------- | ----------------------------------------------------------------------------- |
| **Frontend**        | React 19, Vite, React Router DOM, Axios, Recharts, Lucide React, CSS3         |
| **Backend**         | Python 3.11+, FastAPI, Pydantic, PyJWT, Uvicorn                               |
| **Database & Auth** | Supabase (PostgreSQL, Supabase Auth, Row Level Security)                      |
| **AI Services**     | Google Gemini API (`google-genai` SDK)                                      |
| **Testing**         | Pytest (backend unit & API integration tests), Oxlint + Vite build (frontend) |
| **Deployment**      | Vercel (Frontend), Render (Backend), Supabase (Database & Auth)               |

---

## 3. Project Architecture & Folder Structure

```text
EduQuizPortal/
├── database/
│   ├── 001_schema.sql          # Tables, constraints, indexes, triggers (auto student profile + role guard)
│   ├── 002_rls_policies.sql    # Row Level Security policies protecting answers, attempts, and admin tables
│   ├── 003_seed_data.sql       # 6 default subjects, 30 seed questions, 6 published quizzes
│   └── 004_create_admin.sql    # SQL snippet to safely promote a user to admin
├── backend/
│   ├── app/
│   │   ├── main.py             # FastAPI app, CORS, /health endpoint, router registration
│   │   ├── config.py           # Pydantic Settings from environment variables
│   │   ├── database.py         # Supabase service-role client initialization
│   │   ├── dependencies.py     # JWT verification (HS256 / JWKS / Auth fallback) & role guards
│   │   ├── schemas/            # Pydantic validation models
│   │   ├── routers/            # auth, users, questions, quizzes, attempts, results, leaderboard, analytics, ai
│   │   ├── services/           # scoring_service.py, quiz_service.py, gemini_service.py
│   │   └── tests/              # pytest unit and API integration tests
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/         # Brand, Layout, ProtectedRoute, UI primitives
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── lib/                # supabase.js, api.js (Axios + JWT interceptor)
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx
│   │   │   ├── AuthPage.jsx
│   │   │   ├── ResetPasswordPage.jsx
│   │   │   ├── admin/          # AdminDashboard, ManageQuizzes, QuestionBank, StudentsPage, AnalyticsPage, ReportsPage, AIQuizGenerator
│   │   │   ├── student/        # StudentDashboard, ExploreQuizzes, QuizAttemptPage, MyAttempts, MyResults, LeaderboardPage, AIAssistantPage
│   │   │   └── shared/         # ProfilePage
│   │   ├── App.jsx             # React Router routes
│   │   ├── index.css           # Full-width purple & white EduQuiz theme
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── vercel.json             # React Router SPA fallback rewrite
│   └── vite.config.js
├── render.yaml                 # Render backend deployment blueprint
└── README.md
```

---

## 4. Database Schema (Supabase PostgreSQL)

The schema in `database/001_schema.sql` defines 9 tables:

1. `profiles` — Linked 1:1 to `auth.users(id)` (`full_name`, `email`, `role`, `avatar_url`).
2. `subjects` — Curriculum subjects (`Python`, `Java`, `SQL`, `Artificial Intelligence`, `Machine Learning`, `Computer Science`, plus custom subjects).
3. `questions` — Question bank (`question_text`, `option_1`..`option_4`, `correct_answer` A–D, `explanation`, `subject`, `difficulty`, `question_type`).
4. `quizzes` — Quiz metadata (`title`, `description`, `subject`, `difficulty`, `total_marks`, `question_count`, `duration_minutes`, `is_published`, `feedback_mode`, `shuffle_questions`, `shuffle_options`, `pass_percentage`).
5. `quiz_questions` — Junction table linking `quizzes` and `questions` with `marks` and `question_order`.
6. `attempts` — Student quiz attempts (`student_id`, `quiz_id`, `score`, `total_marks`, `percentage`, `status`, `question_snapshot`, `started_at`, `submitted_at`, `duration_seconds`).
7. `answers` — Per-question student responses (`attempt_id`, `question_id`, `selected_answer`, `is_correct`, `marks_obtained`).
8. `reports` — Saved administrative performance report snapshots.
9. `ai_chat_messages` — Persistent student AI Learning Assistant conversation history.

---

## 5. Supabase Configuration

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard and execute the migration files **in order**:
   - `database/001_schema.sql`
   - `database/002_rls_policies.sql`
   - `database/003_seed_data.sql`
3. Open **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:5173` (or your Vercel URL in production).
   - Add Redirect URLs: `http://localhost:5173/reset-password` and `https://your-vercel-app.vercel.app/reset-password`.
4. Open **Project Settings → API** and copy:
   - **Project URL** (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - **anon public key** (`VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY` — **backend only, never expose in frontend**)
   - **JWT Secret** (`SUPABASE_JWT_SECRET`, if your project uses legacy HS256 tokens; newer ECC/RS256 projects verify automatically via JWKS)
5. **Creating the first Admin account**:
   - Register an account normally via the UI (e.g., `admin@eduquiz.com`), or create the user in **Authentication → Users**.
   - Run `database/004_create_admin.sql` in the Supabase SQL Editor (updating the email to your admin email) to promote that user to `role = 'admin'`.

---

## 6. Gemini API Configuration

1. Visit [Google AI Studio](https://aistudio.google.com/apikey) and generate an API key.
2. Add it to `backend/.env` as `GEMINI_API_KEY=your_api_key_here`.
3. Never place `GEMINI_API_KEY` inside `frontend/.env` or any JavaScript file. All AI requests go through FastAPI (`/api/ai/generate-quiz` and `/api/ai/assistant/chat`).

---

## 7. Environment Variables

### `backend/.env`

Create `backend/.env` with:

```env
APP_NAME=EduQuiz Portal API
ENVIRONMENT=development
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_JWT_SECRET=

GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite

AI_CHAT_RATE_LIMIT_PER_MIN=20
AI_GENERATOR_RATE_LIMIT_PER_MIN=10
```

### `frontend/.env`

Create `frontend/.env` with:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_BASE_URL=http://localhost:8000
```

---

## 8. Running Locally

### Backend Installation & Startup

```bash
cd backend
uv venv --python 3.14        # or: python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Swagger API Docs: `http://localhost:8000/docs`
- Health Endpoint: `http://localhost:8000/health`

### Frontend Installation & Startup

```bash
cd frontend
npm install
npm run dev
```

- Local Web App: `http://localhost:5173`

---

## 9. API Documentation

Interactive OpenAPI/Swagger documentation is available at `/docs` when running FastAPI. Summary of key endpoints:

- **Health**: `GET /`, `GET /health`
- **Auth & Profile**: `GET /api/auth/me`, `PUT /api/auth/profile`
- **Subjects & Students**: `GET /api/subjects`, `POST /api/subjects` (Admin), `GET /api/users/students` (Admin), `GET /api/users/students/{id}` (Admin)
- **Question Bank (Admin)**: `GET /api/questions`, `GET /api/questions/{id}`, `POST /api/questions`, `POST /api/questions/bulk`, `PUT /api/questions/{id}`, `DELETE /api/questions/{id}`
- **Quizzes**: `GET /api/quizzes`, `GET /api/quizzes/{id}`, `POST /api/quizzes` (Admin), `PUT /api/quizzes/{id}` (Admin), `PATCH /api/quizzes/{id}/publish` (Admin), `PUT /api/quizzes/{id}/questions` (Admin), `DELETE /api/quizzes/{id}` (Admin)
- **Attempts**: `GET /api/attempts/my`, `POST /api/attempts/start`, `GET /api/attempts/{attempt_id}`, `PUT /api/attempts/{attempt_id}/answer`, `POST /api/attempts/{attempt_id}/submit`
- **Results & Leaderboard**: `GET /api/results/my`, `GET /api/results/{attempt_id}`, `GET /api/leaderboard`
- **Analytics & Reports (Admin)**: `GET /api/analytics/admin`, `GET /api/analytics/student`, `GET /api/analytics/reports`, `POST /api/analytics/reports`, `GET /api/analytics/reports/csv`
- **AI Features**: `POST /api/ai/generate-quiz` (Admin), `GET /api/ai/assistant/history`, `DELETE /api/ai/assistant/history`, `POST /api/ai/assistant/chat`

---

## 10. Running Tests

### Backend Tests (Pytest)

```bash
cd backend
pytest -v
```

Tests cover server-side scoring, randomization & answer sanitization, timer grace-period logic, role-based access control (students blocked from admin endpoints), duplicate submission prevention (`409 Conflict`), quiz/question CRUD, CSV report generation, and mocked/unconfigured Gemini endpoints.

### Frontend Linting & Production Build

```bash
cd frontend
npm run lint
npm run build
```

---

## 11. Deployment Instructions

### Step 1: Deploy Database (Supabase)

Run `database/001_schema.sql`, `database/002_rls_policies.sql`, and `database/003_seed_data.sql` in the Supabase SQL Editor.

### Step 2: Deploy Backend (Render)

1. Push the repository to GitHub.
2. On [render.com](https://render.com), create a **New Web Service** (or import `render.yaml`):
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path**: `/health`
3. Add environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `FRONTEND_URL`, `CORS_ORIGINS`).
4. Verify `https://your-render-service.onrender.com/health` returns `{"status": "ok", "database_status": "connected"}`.

### Step 3: Deploy Frontend (Vercel)

1. On [vercel.com](https://vercel.com), import the GitHub repository and set **Root Directory** to `frontend`.
2. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
3. `frontend/vercel.json` automatically enables React Router SPA fallback rewrites.
4. Add environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL=https://your-render-service.onrender.com`.
5. Update `FRONTEND_URL` and `CORS_ORIGINS` on Render and Redirect URLs in Supabase Auth with your deployed Vercel URL.

---

## 12. Common Errors & Solutions

| Issue                                              | Solution                                                                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **CORS blocked in browser**                  | Ensure `CORS_ORIGINS` and `FRONTEND_URL` in `backend/.env` (or Render) match your exact frontend URL without a trailing slash. |
| **503 Supabase not configured**              | Check `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` and restart Uvicorn.                                    |
| **503 Gemini API key not configured**        | Set a valid `GEMINI_API_KEY` in `backend/.env`.                                                                                  |
| **Admin login says insufficient privileges** | Public registration always assigns `student`. Run `database/004_create_admin.sql` for your admin email in Supabase SQL Editor.   |
| **404 on page refresh in Vercel**            | Ensure `frontend/vercel.json` is committed in the `frontend` root directory.                                                     |
