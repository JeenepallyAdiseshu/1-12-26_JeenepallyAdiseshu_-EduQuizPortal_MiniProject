# EduQuiz Portal

An AI-powered quiz management platform built to make learning and conducting assessments easier.

EduQuiz Portal allows administrators to manage subjects, questions, and quizzes, while students can participate in quizzes and track their performance. It also uses Google Gemini AI to generate questions based on a selected subject, topic, and difficulty level.

## Features

- **Admin Dashboard:** Manage subjects, questions, quizzes, and student activities.
- **Student Dashboard:** View available quizzes, attend assessments, and check results.
- **AI Quiz Generator:** Generate topic-specific multiple-choice questions using Google Gemini AI.
- **Question Bank:** Store, manage, edit, and reuse questions.
- **Quiz Management:** Create and publish quizzes for students.
- **Automatic Evaluation:** Calculate scores based on student answers.
- **Performance Tracking:** View quiz results and monitor student progress.
- **AI Learning Assistant:** Provide students with an AI-powered learning support feature.

## Technologies Used

**Frontend**

- React.js
- Vite
- JavaScript
- CSS

**Backend**

- Python
- FastAPI

**Database and Authentication**

- Supabase
- PostgreSQL

**AI Integration**

- Google Gemini API

## Project Structure

```text
EduQuizPortal/
│
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   ├── services/
│   │   ├── tests/
│   │   ├── main.py
│   │   └── database.py
│   │
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── README.md
└── render.yaml
```

## Getting Started

Follow these steps to run the project on your local system.

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd EduQuizPortal
```

### 2. Backend Setup

Open a terminal and navigate to the backend folder.

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install the required packages:

```bash
pip install -r requirements.txt
```

Configure the required environment variables in your backend `.env` file. These include your Supabase URL, Supabase key, and Gemini API key. Use the variable names expected by the existing backend configuration.

Start the backend server:

```bash
uvicorn app.main:app --reload
```

Backend runs at:

`http://localhost:8000`

API documentation:

`http://localhost:8000/docs`

### 3. Frontend Setup

Open another terminal and navigate to the frontend folder.

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Configure the frontend API URL using the environment variable expected by the project.

Start the development server:

```bash
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## Environment Configuration

The application requires the following services:

- Supabase project for database and authentication.
- Google Gemini API key for AI-powered features.
- Backend and frontend environment configuration.

**Note:** Keep API keys and other sensitive credentials private. Never upload `.env` files to GitHub.

## How It Works

1. The administrator logs in and manages the quiz content.
2. Subjects and topics are selected for quiz creation.
3. Gemini AI can generate questions based on the selected requirements.
4. The administrator reviews and saves the generated questions.
5. Students log in and attend the published quizzes.
6. The system evaluates their answers and stores the results.
7. Students can view their performance and use the AI Learning Assistant.

## Future Enhancements

- More AI-powered question generation options.
- Improved student performance analytics.
- Personalized learning recommendations.
- Additional question formats.
- Enhanced reporting and dashboard features.

## Project Objective

The main objective of EduQuiz Portal is to provide a simple platform where administrators can manage assessments and students can practice and evaluate their knowledge. By integrating Gemini AI, the platform also makes question creation easier and supports a more interactive learning experience.

## Author

**Jeenepally Adiseshu**


---

*EduQuiz Portal – Making learning and assessments easier.*
