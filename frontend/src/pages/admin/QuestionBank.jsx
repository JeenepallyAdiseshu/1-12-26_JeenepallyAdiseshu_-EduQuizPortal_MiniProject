import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit2, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmModal, EmptyState, LoadingState, PageHead, Panel, formatDate } from '../../components/UI';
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

const EMPTY_FORM = {
  subject: 'Python',
  difficulty: 'Easy',
  question_type: 'mcq',
  question_text: '',
  option_1: '',
  option_2: '',
  option_3: '',
  option_4: '',
  correct_answer: 'A',
  explanation: '',
};

export function QuestionBank() {
  const { notify } = useToast();
  const [questions, setQuestions] = useState([]);
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [newSubjectOpen, setNewSubjectOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [qs, subs] = await Promise.all([api.getQuestions(), api.getSubjects()]);
      setQuestions(qs);
      const merged = Array.from(
        new Set([...DEFAULT_SUBJECTS, ...(subs || []).map((s) => s.name)])
      );
      setSubjects(merged);
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to load question bank.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (subjectFilter !== 'All' && item.subject !== subjectFilter) return false;
      if (difficultyFilter !== 'All' && item.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        item.question_text.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        (item.explanation || '').toLowerCase().includes(q)
      );
    });
  }, [questions, search, subjectFilter, difficultyFilter]);

  const handleEdit = (q) => {
    setEditingId(q.id);
    setForm({
      subject: q.subject,
      difficulty: q.difficulty,
      question_type: q.question_type || 'mcq',
      question_text: q.question_text,
      option_1: q.option_1,
      option_2: q.option_2,
      option_3: q.option_3 || '',
      option_4: q.option_4 || '',
      correct_answer: q.correct_answer,
      explanation: q.explanation || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.question_text.trim() || !form.option_1.trim() || !form.option_2.trim()) {
      notify('Please fill in the question text and required options.', 'error');
      return;
    }
    if (
      form.question_type === 'mcq' &&
      (!form.option_3.trim() || !form.option_4.trim())
    ) {
      notify('Multiple-choice questions require all 4 options.', 'error');
      return;
    }

    const payload = {
      ...form,
      question_text: form.question_text.trim(),
      option_1: form.option_1.trim(),
      option_2: form.option_2.trim(),
      option_3: form.question_type === 'true_false' ? null : form.option_3.trim() || null,
      option_4: form.question_type === 'true_false' ? null : form.option_4.trim() || null,
      explanation: form.explanation.trim(),
    };

    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateQuestion(editingId, payload);
        setQuestions((prev) => prev.map((q) => (q.id === editingId ? updated : q)));
        notify('Question updated successfully.');
      } else {
        const created = await api.createQuestion(payload);
        setQuestions((prev) => [created, ...prev]);
        notify('Question added to the Question Bank.');
      }
      resetForm();
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to save question.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteQuestion(deleteTarget.id);
      setQuestions((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      if (editingId === deleteTarget.id) resetForm();
      notify('Question deleted.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to delete question.'), 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    if (newSubjectName.trim().length < 2) {
      notify('Enter a subject name.', 'error');
      return;
    }
    try {
      const created = await api.createSubject({
        name: newSubjectName.trim(),
        short_code: (newSubjectCode.trim() || newSubjectName.trim().slice(0, 2)).toUpperCase(),
      });
      setSubjects((prev) => Array.from(new Set([...prev, created.name])));
      setForm((prev) => ({ ...prev, subject: created.name }));
      setNewSubjectName('');
      setNewSubjectCode('');
      setNewSubjectOpen(false);
      notify(`Subject "${created.name}" added.`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not add subject.'), 'error');
    }
  };

  return (
    <>
      <PageHead
        tag="CONTENT LIBRARY"
        title="Question Bank"
        desc="Create, edit, search, and filter reusable questions across subjects and difficulty levels."
        action={
          <button type="button" className="btn secondary" onClick={() => setNewSubjectOpen(true)}>
            <Plus size={15} />
            Add Custom Subject
          </button>
        }
      />

      <div className="grid-split">
        <Panel
          title={editingId ? 'Edit Question' : 'Add New Question'}
          subtitle={editingId ? 'Update selected question details' : 'Add a question to Supabase'}
          action={
            editingId && (
              <button type="button" className="btn sm secondary" onClick={resetForm}>
                <X size={14} /> Cancel Edit
              </button>
            )
          }
        >
          <form className="form-grid" onSubmit={handleSubmit}>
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
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </label>

            <label className="field wide">
              <span className="field-label">Question Type</span>
              <select
                value={form.question_type}
                onChange={(e) => {
                  const qt = e.target.value;
                  if (qt === 'true_false') {
                    setForm({
                      ...form,
                      question_type: qt,
                      option_1: 'True',
                      option_2: 'False',
                      option_3: '',
                      option_4: '',
                      correct_answer: form.correct_answer === 'B' ? 'B' : 'A',
                    });
                  } else {
                    setForm({ ...form, question_type: qt });
                  }
                }}
              >
                <option value="mcq">Multiple Choice (4 options)</option>
                <option value="true_false">True / False</option>
              </select>
            </label>

            <label className="field wide">
              <span className="field-label">Question Text</span>
              <textarea
                rows={3}
                value={form.question_text}
                onChange={(e) => setForm({ ...form, question_text: e.target.value })}
                placeholder="Type a clear, unambiguous question..."
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Option A</span>
              <input
                value={form.option_1}
                onChange={(e) => setForm({ ...form, option_1: e.target.value })}
                placeholder="Option A"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Option B</span>
              <input
                value={form.option_2}
                onChange={(e) => setForm({ ...form, option_2: e.target.value })}
                placeholder="Option B"
                required
              />
            </label>

            {form.question_type === 'mcq' && (
              <>
                <label className="field">
                  <span className="field-label">Option C</span>
                  <input
                    value={form.option_3}
                    onChange={(e) => setForm({ ...form, option_3: e.target.value })}
                    placeholder="Option C"
                    required
                  />
                </label>
                <label className="field">
                  <span className="field-label">Option D</span>
                  <input
                    value={form.option_4}
                    onChange={(e) => setForm({ ...form, option_4: e.target.value })}
                    placeholder="Option D"
                    required
                  />
                </label>
              </>
            )}

            <label className="field wide">
              <span className="field-label">Correct Answer</span>
              <select
                value={form.correct_answer}
                onChange={(e) => setForm({ ...form, correct_answer: e.target.value })}
              >
                <option value="A">Option A {form.option_1 ? `— ${form.option_1}` : ''}</option>
                <option value="B">Option B {form.option_2 ? `— ${form.option_2}` : ''}</option>
                {form.question_type === 'mcq' && (
                  <>
                    <option value="C">Option C {form.option_3 ? `— ${form.option_3}` : ''}</option>
                    <option value="D">Option D {form.option_4 ? `— ${form.option_4}` : ''}</option>
                  </>
                )}
              </select>
            </label>

            <label className="field wide">
              <span className="field-label">Explanation (shown to students based on feedback settings)</span>
              <textarea
                rows={2}
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                placeholder="Explain why this answer is correct..."
              />
            </label>

            <div className="wide">
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
                {editingId ? 'Update Question' : 'Save Question'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel
          title={`Saved Questions (${filtered.length})`}
          subtitle={`Total in Question Bank: ${questions.length}`}
        >
          <div className="filters-bar">
            <div className="search-input-wrap">
              <Search size={16} />
              <input
                className="input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions or explanations..."
              />
            </div>
            <select
              className="select"
              style={{ width: 170 }}
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="All">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 140 }}
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
            >
              <option value="All">All Levels</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          {loading ? (
            <LoadingState text="Loading questions..." />
          ) : filtered.length ? (
            filtered.map((q) => (
              <div className="list-row" key={q.id}>
                <div className="list-main">
                  <b>{q.question_text}</b>
                  <small>
                    {q.subject} · {q.difficulty} · Correct: <b>{q.correct_answer}</b> · Added{' '}
                    {formatDate(q.created_at)}
                  </small>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn sm secondary"
                    onClick={() => handleEdit(q)}
                    title="Edit question"
                  >
                    <Edit2 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn sm outline-danger"
                    onClick={() => setDeleteTarget(q)}
                    title="Delete question"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              title="No matching questions"
              text="Add a question using the form or adjust your search filters."
            />
          )}
        </Panel>
      </div>

      {newSubjectOpen && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal">
            <h2 style={{ fontSize: 20, marginBottom: 6 }}>Add New Subject</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              Extend your platform with additional academic subjects.
            </p>
            <form className="form-grid" style={{ gridTemplateColumns: '1fr' }} onSubmit={handleAddSubject}>
              <label className="field">
                <span className="field-label">Subject Name</span>
                <input
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="e.g. Cloud Computing"
                  required
                />
              </label>
              <label className="field">
                <span className="field-label">Short Code (2-3 letters)</span>
                <input
                  value={newSubjectCode}
                  onChange={(e) => setNewSubjectCode(e.target.value)}
                  placeholder="e.g. CC"
                  maxLength={4}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setNewSubjectOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn primary">
                  Create Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete question?"
        message="This will permanently remove the question from the Question Bank and any linked quizzes."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
