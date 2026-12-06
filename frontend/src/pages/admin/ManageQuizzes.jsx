import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Edit2,
  Eye,
  EyeOff,
  ListChecks,
  Loader2,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  ConfirmModal,
  EmptyState,
  LoadingState,
  PageHead,
  Panel,
  subjectSymbol,
} from '../../components/UI';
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

const EMPTY_QUIZ = {
  title: '',
  subject: 'Python',
  difficulty: 'Medium',
  description: '',
  total_marks: 10,
  question_count: 5,
  duration_minutes: 10,
  pass_percentage: 60,
  feedback_mode: 'immediate',
  shuffle_questions: true,
  shuffle_options: true,
  is_published: true,
};

export function ManageQuizzes() {
  const { notify } = useToast();
  const [quizzes, setQuizzes] = useState([]);
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [bankQuestions, setBankQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(EMPTY_QUIZ);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Question Assignment Modal state
  const [assignQuiz, setAssignQuiz] = useState(null);
  const [selectedQIds, setSelectedQIds] = useState([]);
  const [assignSaving, setAssignSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [qz, subs, qs] = await Promise.all([
        api.getQuizzes({ include_unpublished: true }),
        api.getSubjects(),
        api.getQuestions(),
      ]);
      setQuizzes(qz);
      setBankQuestions(qs);
      setSubjects(Array.from(new Set([...DEFAULT_SUBJECTS, ...(subs || []).map((s) => s.name)])));
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to load quizzes.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_QUIZ);
  };

  const handleEdit = (qz) => {
    setEditingId(qz.id);
    setForm({
      title: qz.title,
      subject: qz.subject,
      difficulty: qz.difficulty,
      description: qz.description || '',
      total_marks: qz.total_marks,
      question_count: qz.question_count,
      duration_minutes: qz.duration_minutes,
      pass_percentage: qz.pass_percentage ?? 60,
      feedback_mode: qz.feedback_mode || 'immediate',
      shuffle_questions: Boolean(qz.shuffle_questions),
      shuffle_options: Boolean(qz.shuffle_options),
      is_published: Boolean(qz.is_published),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3) {
      notify('Quiz title must be at least 3 characters.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateQuiz(editingId, {
          ...form,
          title: form.title.trim(),
          description: form.description.trim(),
        });
        setQuizzes((prev) => prev.map((q) => (q.id === editingId ? { ...q, ...updated } : q)));
        notify('Quiz updated successfully.');
      } else {
        const created = await api.createQuiz({
          ...form,
          title: form.title.trim(),
          description: form.description.trim(),
          auto_select_questions: true,
        });
        setQuizzes((prev) => [created, ...prev]);
        notify('Quiz created successfully!');
      }
      resetForm();
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to save quiz.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (qz) => {
    try {
      const updated = await api.togglePublishQuiz(qz.id, !qz.is_published);
      setQuizzes((prev) => prev.map((q) => (q.id === qz.id ? { ...q, ...updated } : q)));
      notify(updated.is_published ? 'Quiz published to students.' : 'Quiz unpublished.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to update quiz status.'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteQuiz(deleteTarget.id);
      setQuizzes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      if (editingId === deleteTarget.id) resetForm();
      notify('Quiz deleted.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to delete quiz.'), 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const openAssignModal = async (qz) => {
    setAssignQuiz(qz);
    try {
      const detail = await api.getQuizDetail(qz.id);
      setSelectedQIds((detail.questions || []).map((item) => item.question_id));
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not load quiz questions.'), 'error');
      setSelectedQIds([]);
    }
  };

  const toggleQuestionSelection = (qid) => {
    setSelectedQIds((prev) =>
      prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid]
    );
  };

  const saveAssignedQuestions = async () => {
    if (!assignQuiz) return;
    setAssignSaving(true);
    try {
      const marksPerQ = Math.max(
        1,
        Math.round((assignQuiz.total_marks || selectedQIds.length || 1) / Math.max(1, selectedQIds.length))
      );
      const items = selectedQIds.map((qid, idx) => ({
        question_id: qid,
        marks: marksPerQ,
        question_order: idx + 1,
      }));
      await api.updateQuizQuestions(assignQuiz.id, items);
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === assignQuiz.id
            ? {
                ...q,
                assigned_question_count: items.length,
                question_count: items.length || q.question_count,
                total_marks: items.length ? items.length * marksPerQ : q.total_marks,
              }
            : q
        )
      );
      setAssignQuiz(null);
      notify(`Assigned ${items.length} question(s) to "${assignQuiz.title}".`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to assign questions.'), 'error');
    } finally {
      setAssignSaving(false);
    }
  };

  return (
    <>
      <PageHead
        tag="ASSESSMENT MANAGEMENT"
        title="Manage Quizzes"
        desc="Create, edit, publish/unpublish quizzes, and configure questions from your Question Bank."
      />

      <div className="grid-split">
        <Panel
          title={editingId ? 'Edit Quiz' : 'Create New Quiz'}
          subtitle={editingId ? 'Modify quiz settings' : 'Automatically selects subject questions or customize later'}
          action={
            editingId && (
              <button type="button" className="btn sm secondary" onClick={resetForm}>
                <X size={14} /> Cancel
              </button>
            )
          }
        >
          <form className="form-grid" onSubmit={handleSubmit}>
            <label className="field wide">
              <span className="field-label">Quiz Title</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Python Data Structures Assessment"
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Subject</span>
              <select
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Difficulty</span>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
                <option value="Mixed">Mixed</option>
              </select>
            </label>

            <label className="field wide">
              <span className="field-label">Description & Instructions</span>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe topics covered and instructions for students..."
              />
            </label>

            <label className="field">
              <span className="field-label">Question Count</span>
              <input
                type="number"
                min={1}
                max={100}
                value={form.question_count}
                onChange={(e) => setForm({ ...form, question_count: Number(e.target.value) })}
              />
            </label>

            <label className="field">
              <span className="field-label">Total Marks</span>
              <input
                type="number"
                min={1}
                max={500}
                value={form.total_marks}
                onChange={(e) => setForm({ ...form, total_marks: Number(e.target.value) })}
              />
            </label>

            <label className="field">
              <span className="field-label">Duration (minutes)</span>
              <input
                type="number"
                min={1}
                max={180}
                value={form.duration_minutes}
                onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })}
              />
            </label>

            <label className="field">
              <span className="field-label">Pass Threshold (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={form.pass_percentage}
                onChange={(e) => setForm({ ...form, pass_percentage: Number(e.target.value) })}
              />
            </label>

            <label className="field wide">
              <span className="field-label">Student Feedback Mode</span>
              <select
                value={form.feedback_mode}
                onChange={(e) => setForm({ ...form, feedback_mode: e.target.value })}
              >
                <option value="immediate">Immediate (show score, correct answers & explanations)</option>
                <option value="score_only">Score Only (hide answer key after submission)</option>
                <option value="after_publish">After Publish (review enabled while published)</option>
              </select>
            </label>

            <div className="wide" style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.shuffle_questions}
                  onChange={(e) => setForm({ ...form, shuffle_questions: e.target.checked })}
                  style={{ width: 'auto' }}
                />
                Randomize question order
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.shuffle_options}
                  onChange={(e) => setForm({ ...form, shuffle_options: e.target.checked })}
                  style={{ width: 'auto' }}
                />
                Randomize answer options
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  style={{ width: 'auto' }}
                />
                Publish immediately
              </label>
            </div>

            <div className="wide">
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
                {editingId ? 'Save Quiz Changes' : 'Create Quiz'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel
          title={`All Quizzes (${quizzes.length})`}
          subtitle="Manage visibility, edit settings, or assign questions"
        >
          {loading ? (
            <LoadingState text="Loading quizzes..." />
          ) : quizzes.length ? (
            quizzes.map((qz) => (
              <div className="list-row" key={qz.id} style={{ flexWrap: 'wrap' }}>
                <div className="subject-icon">{subjectSymbol(qz.subject)}</div>
                <div className="list-main">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <b>{qz.title}</b>
                    <span className={`pill ${qz.is_published ? 'good' : 'neutral'}`}>
                      {qz.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <small>
                    {qz.subject} · {qz.difficulty} · {qz.duration_minutes} min ·{' '}
                    {qz.assigned_question_count || qz.question_count} questions · {qz.total_marks}{' '}
                    marks
                  </small>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn sm soft"
                    onClick={() => openAssignModal(qz)}
                    title="Assign questions"
                  >
                    <ListChecks size={14} /> Questions
                  </button>
                  <button
                    type="button"
                    className="btn sm secondary"
                    onClick={() => handleTogglePublish(qz)}
                    title={qz.is_published ? 'Unpublish quiz' : 'Publish quiz'}
                  >
                    {qz.is_published ? <EyeOff size={14} /> : <Eye size={14} />}
                    {qz.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="btn sm secondary"
                    onClick={() => handleEdit(qz)}
                    title="Edit quiz"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn sm outline-danger"
                    onClick={() => setDeleteTarget(qz)}
                    title="Delete quiz"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              title="No quizzes created yet"
              text="Create your first quiz using the form on the left."
            />
          )}
        </Panel>
      </div>

      {/* Assign Questions Modal */}
      {assignQuiz && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal wide">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h2 style={{ fontSize: 20 }}>Configure Questions: {assignQuiz.title}</h2>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Selected: <b>{selectedQIds.length}</b> question(s) from Question Bank
                </p>
              </div>
              <button type="button" className="btn sm secondary" onClick={() => setAssignQuiz(null)}>
                <X size={15} />
              </button>
            </div>

            <div style={{ maxHeight: 380, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10, padding: '4px 12px' }}>
              {bankQuestions.length ? (
                bankQuestions.map((q) => {
                  const checked = selectedQIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      onClick={() => toggleQuestionSelection(q.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '11px 4px',
                        borderBottom: '1px solid var(--border)',
                        cursor: 'pointer',
                      }}
                    >
                      {checked ? (
                        <CheckSquare size={18} color="var(--primary)" />
                      ) : (
                        <Square size={18} color="var(--text-muted)" />
                      )}
                      <div style={{ flex: 1 }}>
                        <b style={{ fontSize: 13, display: 'block' }}>{q.question_text}</b>
                        <small style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                          {q.subject} · {q.difficulty}
                        </small>
                      </div>
                    </div>
                  );
                })
              ) : (
                <EmptyState
                  title="Question Bank is empty"
                  text="Add questions in the Question Bank before assigning them to a quiz."
                />
              )}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setAssignQuiz(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={assignSaving}
                onClick={saveAssignedQuestions}
              >
                {assignSaving ? 'Saving...' : `Save Selection (${selectedQIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete quiz?"
        message={`Deleting "${deleteTarget?.title}" will also remove student attempts associated with this quiz.`}
        confirmLabel="Delete Quiz"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
