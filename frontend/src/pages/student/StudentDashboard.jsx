import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, Clock, Sparkles, TrendingUp } from 'lucide-react';
import {
  EmptyState,
  LoadingState,
  MetricCard,
  Panel,
  formatDate,
  subjectSymbol,
} from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function StudentDashboard() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startingQuizId, setStartingQuizId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getStudentStats(), api.getQuizzes(), api.getMyResults()])
      .then(([st, qzs, res]) => {
        if (!active) return;
        setStats(st);
        setQuizzes(qzs || []);
        setResults(res?.results || []);
      })
      .catch((err) => {
        if (active) notify(extractErrorMessage(err, 'Failed to load dashboard.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const handleStartQuiz = async (quizId) => {
    setStartingQuizId(quizId);
    try {
      const attempt = await api.startAttempt(quizId);
      navigate(`/student/quiz/${attempt.attempt_id}`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Unable to start quiz.'), 'error');
    } finally {
      setStartingQuizId(null);
    }
  };

  if (loading) return <LoadingState text="Loading your learning workspace..." />;

  const firstName = (profile?.full_name || 'Student').split(' ')[0];

  return (
    <>
      <div className="welcome-banner">
        <div>
          <span className="eyebrow light">YOUR LEARNING OVERVIEW</span>
          <h1>Welcome back, {firstName}!</h1>
          <p>
            Explore timed quizzes across programming, SQL, AI, and Computer Science, review instant
            explanations, and climb the student leaderboard.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/student/quizzes" className="btn white">
              Explore Quizzes →
            </Link>
            <Link to="/student/assistant" className="btn secondary">
              <Sparkles size={15} /> Ask AI Assistant
            </Link>
          </div>
        </div>
        <div className="welcome-art">
          <BookOpen size={56} color="#ffffff" />
          <div className="welcome-badge">
            {stats?.leaderboard_rank ? `Rank #${stats.leaderboard_rank}` : 'Keep Growing!'}
          </div>
        </div>
      </div>

      <div className="stats-grid four">
        <MetricCard
          label="Available Quizzes"
          value={stats?.available_quizzes ?? quizzes.length}
          sub="Published & ready to attempt"
          icon={<BookOpen size={18} />}
        />
        <MetricCard
          label="Completed Quizzes"
          value={stats?.completed_quizzes ?? 0}
          sub={`${stats?.total_attempts ?? 0} total attempts`}
          icon={<CheckCircle2 size={18} />}
        />
        <MetricCard
          label="Average Score"
          value={`${stats?.average_score ?? 0}%`}
          sub="Across submitted quizzes"
          icon={<TrendingUp size={18} />}
        />
        <MetricCard
          label="Leaderboard Position"
          value={stats?.leaderboard_rank ? `#${stats.leaderboard_rank}` : '—'}
          sub={
            stats?.total_ranked_students
              ? `Out of ${stats.total_ranked_students} students`
              : 'Complete a quiz to rank'
          }
          icon={<Award size={18} />}
        />
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 14,
        }}
      >
        <div>
          <h2 style={{ fontSize: 19 }}>Recommended Quizzes</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Select an assessment to start immediately
          </p>
        </div>
        <Link to="/student/quizzes" className="text-link">
          View all quizzes →
        </Link>
      </div>

      {quizzes.length ? (
        <div className="quiz-grid" style={{ marginBottom: 24 }}>
          {quizzes.slice(0, 3).map((qz) => (
            <article className="quiz-card" key={qz.id}>
              <div className="quiz-card-top">
                <div className="subject-icon">{subjectSymbol(qz.subject)}</div>
                <span className="pill neutral">{qz.difficulty}</span>
              </div>
              <div className="quiz-card-subject">{qz.subject}</div>
              <h3>{qz.title}</h3>
              <p className="quiz-card-desc">
                {qz.description || 'Test your understanding with timed multiple-choice questions.'}
              </p>
              <div className="quiz-meta">
                <span>
                  <BookOpen size={14} /> {qz.assigned_question_count || qz.question_count} Questions
                </span>
                <span>
                  <Clock size={14} /> {qz.duration_minutes} min
                </span>
              </div>
              <button
                type="button"
                className="btn soft full"
                disabled={startingQuizId === qz.id}
                onClick={() => handleStartQuiz(qz.id)}
              >
                {startingQuizId === qz.id ? 'Starting Quiz...' : 'Start Quiz →'}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="No published quizzes available"
            text="Check back soon once your instructor publishes new assessments."
          />
        </Panel>
      )}

      <div className="grid-split">
        <Panel
          title="Recent Results"
          subtitle="Your latest evaluated quizzes"
          action={
            <Link to="/student/results" className="text-link">
              View all results →
            </Link>
          }
        >
          {results.length ? (
            results.slice(0, 4).map((r) => (
              <div className="list-row" key={r.attempt_id}>
                <div
                  className="metric-icon"
                  style={{
                    background: r.passed ? 'var(--success-bg)' : 'var(--warning-bg)',
                    color: r.passed ? 'var(--success)' : 'var(--warning)',
                  }}
                >
                  <CheckCircle2 size={16} />
                </div>
                <div className="list-main">
                  <b>{r.quiz_title}</b>
                  <small>
                    {r.subject} · {formatDate(r.submitted_at)} · {r.score}/{r.total_marks} marks
                  </small>
                </div>
                <span className={`pill ${r.passed ? 'good' : 'warn'}`}>{r.percentage}%</span>
              </div>
            ))
          ) : (
            <EmptyState
              title="No completed quizzes yet"
              text="Start your first quiz above to track your progress and scores."
            />
          )}
        </Panel>

        <div className="assistant-card">
          <div className="ai-banner-icon">
            <Sparkles size={20} />
          </div>
          <h3>AI Learning Assistant</h3>
          <p>
            Stuck on a concept or missed a question in a recent quiz? Chat with your Gemini-powered
            AI study assistant for beginner-friendly explanations, code examples, and practice tips.
          </p>
          <Link to="/student/assistant" className="btn primary">
            Open AI Learning Assistant →
          </Link>
        </div>
      </div>
    </>
  );
}
