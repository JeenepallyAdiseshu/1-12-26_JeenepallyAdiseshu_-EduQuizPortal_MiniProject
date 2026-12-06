import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clock, Search } from 'lucide-react';
import { EmptyState, LoadingState, PageHead, Panel, subjectSymbol } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function ExploreQuizzes() {
  const { notify } = useToast();
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [subjects, setSubjects] = useState(['All']);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getQuizzes(), api.getSubjects()])
      .then(([qzs, subs]) => {
        if (!active) return;
        setQuizzes(qzs || []);
        const names = Array.from(
          new Set([
            ...(subs || []).map((s) => s.name),
            ...(qzs || []).map((q) => q.subject),
          ])
        );
        setSubjects(['All', ...names]);
      })
      .catch((err) => {
        if (active) notify(extractErrorMessage(err, 'Failed to load quizzes.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return quizzes.filter((q) => {
      if (subject !== 'All' && q.subject !== subject) return false;
      if (difficulty !== 'All' && q.difficulty !== difficulty) return false;
      if (!term) return true;
      return (
        q.title.toLowerCase().includes(term) ||
        q.subject.toLowerCase().includes(term) ||
        (q.description || '').toLowerCase().includes(term)
      );
    });
  }, [quizzes, search, subject, difficulty]);

  const handleStart = async (quizId) => {
    setStartingId(quizId);
    try {
      const attempt = await api.startAttempt(quizId);
      navigate(`/student/quiz/${attempt.attempt_id}`);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not start quiz.'), 'error');
    } finally {
      setStartingId(null);
    }
  };

  return (
    <>
      <PageHead
        tag="ASSESSMENT CATALOG"
        title="Explore Quizzes"
        desc="Browse all published quizzes, filter by subject or difficulty, and start your timed attempt."
      />

      <div className="filters-bar">
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quizzes by title, subject, or topic..."
          />
        </div>
        <select
          className="select"
          style={{ width: 200 }}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        >
          {subjects.map((sub) => (
            <option key={sub} value={sub}>
              {sub === 'All' ? 'All Subjects' : sub}
            </option>
          ))}
        </select>
        <select
          className="select"
          style={{ width: 170 }}
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="All">All Difficulties</option>
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
          <option value="Mixed">Mixed</option>
        </select>
      </div>

      {loading ? (
        <LoadingState text="Loading published quizzes..." />
      ) : filtered.length ? (
        <div className="quiz-grid">
          {filtered.map((qz) => (
            <article className="quiz-card" key={qz.id}>
              <div className="quiz-card-top">
                <div className="subject-icon">{subjectSymbol(qz.subject)}</div>
                <span className="pill neutral">{qz.difficulty}</span>
              </div>
              <div className="quiz-card-subject">{qz.subject}</div>
              <h3>{qz.title}</h3>
              <p className="quiz-card-desc">
                {qz.description || 'Practise and evaluate your knowledge in this subject.'}
              </p>
              <div className="quiz-meta">
                <span>
                  <BookOpen size={14} /> {qz.assigned_question_count || qz.question_count} Questions
                </span>
                <span>
                  <Clock size={14} /> {qz.duration_minutes} min
                </span>
                <span>Pass: {qz.pass_percentage ?? 60}%</span>
              </div>
              <button
                type="button"
                className="btn soft full"
                disabled={startingId === qz.id}
                onClick={() => handleStart(qz.id)}
              >
                {startingId === qz.id ? 'Starting Attempt...' : 'Start Quiz →'}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="No quizzes match your filters"
            text="Try clearing your search term or selecting 'All Subjects'."
          />
        </Panel>
      )}
    </>
  );
}
