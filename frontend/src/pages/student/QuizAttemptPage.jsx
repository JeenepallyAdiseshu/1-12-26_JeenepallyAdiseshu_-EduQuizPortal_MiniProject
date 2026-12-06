import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Brand } from '../../components/Brand';
import { ConfirmModal, LoadingState, Panel, formatDuration } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function QuizAttemptPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [attempt, setAttempt] = useState(null);
  const [result, setResult] = useState(null);
  const [answers, setAnswers] = useState({});
  const [qIndex, setQIndex] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  const submittedRef = useRef(false);
  const answersRef = useRef(answers);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const state = await api.getAttempt(attemptId);
        if (!active) return;

        if (state.status !== 'in_progress') {
          const res = await api.getResultDetail(attemptId);
          if (active) setResult(res);
          return;
        }

        setAttempt(state);
        setRemaining(state.remaining_seconds);
        const initialAnswers = {};
        (state.questions || []).forEach((q) => {
          if (q.selected_answer) {
            initialAnswers[q.question_id] = q.selected_answer;
          }
        });
        setAnswers(initialAnswers);
      } catch (err) {
        if (active) {
          notify(extractErrorMessage(err, 'Could not load quiz attempt.'), 'error');
          navigate('/student/quizzes');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [attemptId, navigate, notify]);

  const performSubmit = useCallback(
    async (isAuto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirmSubmit(false);
      try {
        const evaluated = await api.submitAttempt(attemptId, answersRef.current);
        setResult(evaluated);
        notify(
          isAuto
            ? 'Time expired — your quiz was automatically submitted.'
            : 'Quiz submitted and evaluated!'
        );
      } catch (err) {
        const statusCode = err?.response?.status;
        if (statusCode === 409) {
          // Already submitted — fetch existing result safely
          const existing = await api.getResultDetail(attemptId);
          setResult(existing);
        } else {
          submittedRef.current = false;
          notify(extractErrorMessage(err, 'Failed to submit quiz.'), 'error');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, notify]
  );

  // Live countdown timer with automatic submission
  useEffect(() => {
    if (!attempt || result || remaining === null) return undefined;
    if (remaining <= 0) {
      performSubmit(true);
      return undefined;
    }
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          performSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, result, remaining, performSubmit]);

  const handleSelectOption = async (questionId, optionKey) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
    try {
      await api.saveAnswer(attemptId, questionId, optionKey);
    } catch {
      // Best-effort autosave; final submit also transmits full answers map
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <LoadingState text="Preparing your assessment..." />
      </div>
    );
  }

  // Post-submission Result Screen
  if (result) {
    return (
      <div className="quiz-runner-page">
        <header className="quiz-topbar">
          <Brand to="/student/dashboard" />
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/student/quizzes" className="btn secondary">
              Explore More Quizzes
            </Link>
            <Link to="/student/results" className="btn primary">
              My Results
            </Link>
          </div>
        </header>

        <div style={{ width: 'min(100%, 880px)', margin: '30px auto', padding: '0 20px' }}>
          <Panel>
            <div style={{ textAlign: 'center', padding: '10px 0 18px' }}>
              <span className={`pill ${result.passed ? 'good' : 'warn'}`}>
                {result.passed ? 'Assessment Passed' : 'Keep Practising'}
              </span>
              <h1 style={{ fontSize: 28, margin: '10px 0 4px' }}>{result.quiz_title}</h1>
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                {result.subject} · Completed in {formatDuration(result.duration_seconds)}
              </p>

              <div className="score-ring" style={{ '--score': `${result.percentage}%` }}>
                <div className="score-ring-inner">
                  <b>{result.percentage}%</b>
                  <small>
                    {result.score}/{result.total_marks} marks
                  </small>
                </div>
              </div>

              <div className="stats-grid four" style={{ marginBottom: 12 }}>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total Questions</span>
                  </div>
                  <div className="metric-value">{result.total_questions}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Correct</span>
                  </div>
                  <div className="metric-value" style={{ color: 'var(--success)' }}>
                    {result.correct_count}
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Incorrect</span>
                  </div>
                  <div className="metric-value" style={{ color: 'var(--danger)' }}>
                    {result.incorrect_count}
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Unanswered</span>
                  </div>
                  <div className="metric-value" style={{ color: 'var(--warning)' }}>
                    {result.unanswered_count}
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          {result.review_available && result.answers?.length > 0 ? (
            <Panel
              title="Answer Review & Explanations"
              subtitle="Review each question and ask the AI Assistant if you need extra help"
            >
              <div style={{ display: 'grid', gap: 16 }}>
                {result.answers.map((item, idx) => (
                  <div
                    key={item.question_id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 16,
                      background: 'var(--bg)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                        gap: 8,
                      }}
                    >
                      <span className="pill neutral">Question {idx + 1}</span>
                      {item.is_correct ? (
                        <span className="pill good">
                          <CheckCircle2 size={14} /> Correct (+{item.marks_obtained})
                        </span>
                      ) : (
                        <span className="pill danger">
                          <XCircle size={14} />{' '}
                          {item.selected_answer ? 'Incorrect (0)' : 'Unanswered (0)'}
                        </span>
                      )}
                    </div>

                    <h3 style={{ fontSize: 16, marginBottom: 10 }}>{item.question_text}</h3>

                    <div style={{ display: 'grid', gap: 6, fontSize: 13, marginBottom: 10 }}>
                      {Object.entries(item.options || {}).map(([key, text]) => {
                        const isCorrectOpt = key === item.correct_answer;
                        const isSelectedOpt = key === item.selected_answer;
                        return (
                          <div
                            key={key}
                            style={{
                              padding: '8px 12px',
                              borderRadius: 8,
                              border: '1px solid',
                              borderColor: isCorrectOpt
                                ? 'var(--success)'
                                : isSelectedOpt
                                  ? 'var(--danger)'
                                  : 'var(--border)',
                              background: isCorrectOpt
                                ? 'var(--success-bg)'
                                : isSelectedOpt
                                  ? 'var(--danger-bg)'
                                  : '#ffffff',
                              fontWeight: isCorrectOpt || isSelectedOpt ? 700 : 400,
                            }}
                          >
                            {key}. {text}{' '}
                            {isCorrectOpt && ' (Correct Answer)'}
                            {isSelectedOpt && !isCorrectOpt && ' (Your Answer)'}
                          </div>
                        );
                      })}
                    </div>

                    {item.explanation && (
                      <div
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          background: 'var(--primary-soft)',
                          fontSize: 13,
                          color: 'var(--text-heading)',
                          marginBottom: 8,
                        }}
                      >
                        <b>Explanation:</b> {item.explanation}
                      </div>
                    )}

                    {!item.is_correct && (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() =>
                          navigate('/student/assistant', {
                            state: {
                              subject: result.subject,
                              contextQuestion: item.question_text,
                              starterPrompt: `I got this ${result.subject} question wrong: "${item.question_text}". Can you explain the concept and why "${item.options?.[item.correct_answer] || item.correct_answer}" is the right answer?`,
                            },
                          })
                        }
                      >
                        <Sparkles size={14} /> Ask AI Learning Assistant to explain this
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          ) : (
            <Panel title="Score Recorded">
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                This quiz is configured in score-only feedback mode, so detailed answer keys are
                hidden.
              </p>
            </Panel>
          )}
        </div>
      </div>
    );
  }

  if (!attempt || !attempt.questions?.length) return null;

  const questions = attempt.questions;
  const currentQ = questions[qIndex];
  const answeredCount = Object.keys(answers).filter((k) => Boolean(answers[k])).length;
  const progressPct = Math.round(((qIndex + 1) / questions.length) * 100);
  const urgent = remaining !== null && remaining <= 60;

  return (
    <div className="quiz-runner-page">
      <header className="quiz-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Brand to="/student/dashboard" />
          <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 14 }}>
            <b style={{ display: 'block', fontSize: 15 }}>{attempt.quiz_title}</b>
            <small style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              {attempt.subject} · {attempt.difficulty} · {attempt.total_marks} marks
            </small>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className={`quiz-timer ${urgent ? 'urgent' : ''}`}>
            <Clock size={16} />
            <span>{formatClock(remaining ?? 0)}</span>
          </div>
          <button
            type="button"
            className="btn secondary"
            onClick={() => setConfirmExit(true)}
          >
            Exit
          </button>
        </div>
      </header>

      <div className="quiz-runner-body">
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: 8,
            }}
          >
            <span>
              QUESTION {qIndex + 1} OF {questions.length}
            </span>
            <span>
              {answeredCount} of {questions.length} answered
            </span>
          </div>

          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="question-stage">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="pill purple">{currentQ.subject}</span>
              <span className="pill neutral">{currentQ.difficulty}</span>
              <span className="pill neutral">{currentQ.marks} mark(s)</span>
            </div>

            <h2>{currentQ.question_text}</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Select one option below. Your selection is saved automatically.
            </p>

            <div className="option-list">
              {currentQ.options.map((opt, idx) => {
                const displayLetter = String.fromCharCode(65 + idx);
                const selected = answers[currentQ.question_id] === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className={`option-btn ${selected ? 'selected' : ''}`}
                    onClick={() => handleSelectOption(currentQ.question_id, opt.key)}
                  >
                    <span className="option-key">{displayLetter}</span>
                    <span style={{ flex: 1 }}>{opt.text}</span>
                    {selected && <CheckCircle2 size={18} color="var(--primary)" />}
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                borderTop: '1px solid var(--border)',
                paddingTop: 18,
                gap: 12,
              }}
            >
              <button
                type="button"
                className="btn secondary"
                disabled={qIndex === 0}
                onClick={() => setQIndex((i) => i - 1)}
              >
                <ArrowLeft size={15} /> Previous
              </button>

              {qIndex < questions.length - 1 ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setQIndex((i) => i + 1)}
                >
                  Next Question <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn primary"
                  disabled={submitting}
                  onClick={() => setConfirmSubmit(true)}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="spin" /> Submitting...
                    </>
                  ) : (
                    'Submit Quiz ✓'
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <aside className="palette-card">
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-muted)', letterSpacing: 0.7 }}>
            QUESTION PALETTE
          </div>
          <div className="palette-grid">
            {questions.map((q, idx) => {
              const isCurrent = idx === qIndex;
              const isAnswered = Boolean(answers[q.question_id]);
              return (
                <button
                  key={q.question_id}
                  type="button"
                  className={`palette-btn ${isCurrent ? 'current' : ''} ${
                    isAnswered ? 'answered' : ''
                  }`}
                  onClick={() => setQIndex(idx)}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'grid', gap: 5, marginBottom: 16 }}>
            <span>Purple border: Current question</span>
            <span>Green fill: Answered ({answeredCount})</span>
            <span>White: Unanswered ({questions.length - answeredCount})</span>
          </div>
          <button
            type="button"
            className="btn primary full"
            disabled={submitting}
            onClick={() => setConfirmSubmit(true)}
          >
            Finish & Submit Quiz
          </button>
        </aside>
      </div>

      <ConfirmModal
        open={confirmSubmit}
        icon={<HelpCircle size={22} />}
        title="Submit your quiz?"
        message={`You have answered ${answeredCount} of ${questions.length} questions. You cannot change your answers after submission.`}
        confirmLabel="Submit Now"
        loading={submitting}
        onCancel={() => setConfirmSubmit(false)}
        onConfirm={() => performSubmit(false)}
      />

      <ConfirmModal
        open={confirmExit}
        icon={<AlertTriangle size={22} />}
        title="Leave quiz screen?"
        message="Your timer continues running while this attempt is in progress. You can resume it from My Attempts before time expires."
        confirmLabel="Leave to Quizzes"
        onCancel={() => setConfirmExit(false)}
        onConfirm={() => navigate('/student/quizzes')}
      />
    </div>
  );
}
