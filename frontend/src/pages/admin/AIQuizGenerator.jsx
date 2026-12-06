import React, { useEffect, useState } from 'react';
import { Check, Loader2, PlusCircle, Save, Sparkles, Trash2 } from 'lucide-react';
import { EmptyState, PageHead, Panel } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

const DEFAULT_SUBJECTS = [
  'Python',
  'Java',
  'SQL',
  'Artificial Intelligence',
  'Machine Learning',
  'Computer Science',
];

export function AIQuizGenerator() {
  const { notify } = useToast();
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [subject, setSubject] = useState('Python');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [numQuestions, setNumQuestions] = useState(5);
  const [numOptions, setNumOptions] = useState(4);
  const [questionType, setQuestionType] = useState('mcq');

  const [generating, setGenerating] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [creatingQuiz, setCreatingQuiz] = useState(false);

  const [drafts, setDrafts] = useState([]);
  const [savedQuestionIds, setSavedQuestionIds] = useState([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [error, setError] = useState('');
  const [quizTitle, setQuizTitle] = useState('');

  useEffect(() => {
    api
      .getSubjects()
      .then((subs) => {
        setSubjects(Array.from(new Set([...DEFAULT_SUBJECTS, ...(subs || []).map((s) => s.name)])));
      })
      .catch(() => {});
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    if (topic.trim().length < 2) {
      setError('Please enter a specific topic (e.g. Recursion, SQL Joins, Neural Networks).');
      return;
    }

    setGenerating(true);
    try {
      const res = await api.generateAIQuiz({
        subject,
        topic: topic.trim(),
        difficulty,
        num_questions: Number(numQuestions),
        num_options: Number(numOptions),
        question_type: questionType,
      });
      setDrafts(res.questions || []);
      setSavedQuestionIds([]);
      setDisclaimer(res.disclaimer || '');
      setQuizTitle(`${subject}: ${topic.trim()}`);
      notify(`Generated ${res.questions?.length || 0} draft question(s) using Gemini AI.`);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to generate questions with Gemini AI.');
      setError(msg);
      notify(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const updateDraft = (index, field, value) => {
    setSavedQuestionIds([]);
    setDrafts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const removeDraft = (index) => {
    setSavedQuestionIds([]);
    setDrafts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveToBank = async () => {
    if (!drafts.length || savedQuestionIds.length > 0) return;
    setSavingBank(true);
    try {
      const res = await api.createQuestionsBulk(drafts);
      const ids = (res.questions || []).map((q) => q.id);
      setSavedQuestionIds(ids);
      notify(`Saved ${res.count} approved question(s) to the Question Bank!`);
      return res.questions;
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to save questions to Question Bank.'), 'error');
      return null;
    } finally {
      setSavingBank(false);
    }
  };

  const handleCreateQuizFromDrafts = async () => {
    if (!drafts.length) return;
    if (!quizTitle.trim()) {
      notify('Enter a title for the new quiz.', 'error');
      return;
    }

    setCreatingQuiz(true);
    try {
      let qIds = savedQuestionIds;
      if (!qIds.length) {
        const bulkRes = await api.createQuestionsBulk(drafts);
        const savedQuestions = bulkRes.questions || [];
        qIds = savedQuestions.map((q) => q.id);
      }

      await api.createQuiz({
        title: quizTitle.trim(),
        description: `AI-assisted assessment covering ${topic.trim()} (${subject}).`,
        subject,
        difficulty: difficulty === 'Mixed' ? 'Mixed' : difficulty,
        total_marks: qIds.length,
        question_count: qIds.length,
        duration_minutes: Math.max(5, qIds.length * 2),
        is_published: true,
        feedback_mode: 'immediate',
        shuffle_questions: true,
        shuffle_options: true,
        question_ids: qIds,
        auto_select_questions: false,
      });

      notify(`Saved ${qIds.length} questions and published quiz "${quizTitle.trim()}"!`);
      setDrafts([]);
      setTopic('');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to create quiz from generated questions.'), 'error');
    } finally {
      setCreatingQuiz(false);
    }
  };

  return (
    <>
      <PageHead
        tag="GEMINI AI AUTHORING"
        title="AI Quiz Generator"
        desc="Generate structured, topic-specific questions via Google Gemini, review or edit them, and save directly to Supabase."
      />

      <div className="ai-banner">
        <div className="ai-banner-icon">
          <Sparkles size={20} />
        </div>
        <div>
          <b style={{ display: 'block', fontSize: 15 }}>Powered by Google Gemini API (Backend-Secured)</b>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Configure subject, topic, difficulty, and count. Review every generated question before
            saving to your Question Bank or publishing as a live quiz.
          </p>
        </div>
      </div>

      {error && (
        <div className="form-error" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <Panel title="Generation Settings" subtitle="Define what Gemini AI should create">
        <form className="form-grid" onSubmit={handleGenerate}>
          <label className="field">
            <span className="field-label">Subject</span>
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Topic</span>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Decorators & Generators, Joins & Indexes, Gradient Descent"
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Difficulty Level</span>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
              <option value="Mixed">Mixed</option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">Question Type</span>
            <select
              value={questionType}
              onChange={(e) => {
                const qt = e.target.value;
                setQuestionType(qt);
                if (qt === 'true_false') setNumOptions(2);
                else if (numOptions < 3) setNumOptions(4);
              }}
            >
              <option value="mcq">Multiple Choice (MCQ)</option>
              <option value="true_false">True / False</option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">Number of Questions</span>
            <select value={numQuestions} onChange={(e) => setNumQuestions(Number(e.target.value))}>
              {[3, 5, 8, 10, 15].map((n) => (
                <option key={n} value={n}>
                  {n} questions
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Options per Question</span>
            <select
              value={numOptions}
              disabled={questionType === 'true_false'}
              onChange={(e) => setNumOptions(Number(e.target.value))}
            >
              <option value={4}>4 options</option>
              <option value={3}>3 options</option>
              <option value={2}>2 options</option>
            </select>
          </label>

          <div className="wide">
            <button type="submit" className="btn primary lg" disabled={generating}>
              {generating ? (
                <>
                  <Loader2 size={16} className="spin" /> Generating with Gemini AI...
                </>
              ) : (
                <>
                  <Sparkles size={16} /> Generate Questions
                </>
              )}
            </button>
          </div>
        </form>
      </Panel>

      {drafts.length > 0 ? (
        <Panel
          title={`Review Generated Questions (${drafts.length})`}
          subtitle={disclaimer || 'Edit any field below before saving to Supabase'}
          action={
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn secondary"
                disabled={savingBank || creatingQuiz || savedQuestionIds.length > 0}
                onClick={handleSaveToBank}
              >
                {savingBank ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                {savedQuestionIds.length > 0 ? 'Saved to Question Bank' : 'Save All to Question Bank'}
              </button>
            </div>
          }
        >
          <div style={{ display: 'grid', gap: 16 }}>
            {drafts.map((q, idx) => (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 18,
                  background: 'var(--bg)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <span className="pill purple">
                    Question {idx + 1} · {q.difficulty}
                  </span>
                  <button
                    type="button"
                    className="btn sm outline-danger"
                    onClick={() => removeDraft(idx)}
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                </div>

                <div className="form-grid">
                  <label className="field wide">
                    <span className="field-label">Question Text</span>
                    <textarea
                      rows={2}
                      value={q.question_text}
                      onChange={(e) => updateDraft(idx, 'question_text', e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Option A</span>
                    <input
                      value={q.option_1}
                      onChange={(e) => updateDraft(idx, 'option_1', e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Option B</span>
                    <input
                      value={q.option_2}
                      onChange={(e) => updateDraft(idx, 'option_2', e.target.value)}
                    />
                  </label>
                  {q.option_3 !== null && q.option_3 !== undefined && (
                    <label className="field">
                      <span className="field-label">Option C</span>
                      <input
                        value={q.option_3 || ''}
                        onChange={(e) => updateDraft(idx, 'option_3', e.target.value)}
                      />
                    </label>
                  )}
                  {q.option_4 !== null && q.option_4 !== undefined && (
                    <label className="field">
                      <span className="field-label">Option D</span>
                      <input
                        value={q.option_4 || ''}
                        onChange={(e) => updateDraft(idx, 'option_4', e.target.value)}
                      />
                    </label>
                  )}
                  <label className="field">
                    <span className="field-label">Correct Answer</span>
                    <select
                      value={q.correct_answer}
                      onChange={(e) => updateDraft(idx, 'correct_answer', e.target.value)}
                    >
                      <option value="A">Option A</option>
                      <option value="B">Option B</option>
                      {q.option_3 && <option value="C">Option C</option>}
                      {q.option_4 && <option value="D">Option D</option>}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Difficulty</span>
                    <select
                      value={q.difficulty}
                      onChange={(e) => updateDraft(idx, 'difficulty', e.target.value)}
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </label>
                  <label className="field wide">
                    <span className="field-label">Explanation</span>
                    <textarea
                      rows={2}
                      value={q.explanation}
                      onChange={(e) => updateDraft(idx, 'explanation', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: 22,
              padding: 18,
              borderRadius: 12,
              background: 'var(--surface-soft)',
              border: '1px solid var(--primary-border)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'flex-end',
            }}
          >
            <label className="field" style={{ flex: 1, minWidth: 240 }}>
              <span className="field-label">Publish Directly as a New Quiz (Title)</span>
              <input
                className="input"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder="Enter quiz title..."
              />
            </label>
            <button
              type="button"
              className="btn primary"
              disabled={creatingQuiz || savingBank}
              onClick={handleCreateQuizFromDrafts}
            >
              {creatingQuiz ? <Loader2 size={15} className="spin" /> : <PlusCircle size={15} />}
              <Check size={14} />
              Save Questions & Publish Quiz
            </button>
          </div>
        </Panel>
      ) : (
        <Panel title="Generated Drafts" subtitle="Your AI-generated questions will appear here for review">
          <EmptyState
            title="No drafts generated yet"
            text="Choose a subject and topic above, then click 'Generate Questions' to create a draft with Gemini AI."
          />
        </Panel>
      )}
    </>
  );
}
