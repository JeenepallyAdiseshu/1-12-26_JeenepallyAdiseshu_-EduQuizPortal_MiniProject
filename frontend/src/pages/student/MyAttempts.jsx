import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, PlayCircle } from 'lucide-react';
import { EmptyState, LoadingState, PageHead, Panel, formatDate, formatDuration } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function MyAttempts() {
  const { notify } = useToast();
  const navigate = useNavigate();
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getMyAttempts()
      .then((rows) => {
        if (active) setAttempts(rows || []);
      })
      .catch((err) => {
        if (active) notify(extractErrorMessage(err, 'Failed to load attempts.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  return (
    <>
      <PageHead
        tag="ATTEMPT HISTORY"
        title="My Attempts"
        desc="Track every quiz attempt, resume active sessions, or review completed submissions."
      />

      <Panel title={`All Quiz Attempts (${attempts.length})`} subtitle="Chronological attempt log">
        {loading ? (
          <LoadingState text="Loading your attempt history..." />
        ) : attempts.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Quiz</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Percentage</th>
                  <th>Duration</th>
                  <th>Started</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.attempt_id}>
                    <td>
                      <b>{a.quiz_title}</b>
                    </td>
                    <td>{a.subject}</td>
                    <td>
                      <span
                        className={`pill ${
                          a.status === 'submitted'
                            ? 'good'
                            : a.status === 'timed_out'
                              ? 'warn'
                              : 'purple'
                        }`}
                      >
                        {a.status === 'in_progress'
                          ? 'In Progress'
                          : a.status === 'timed_out'
                            ? 'Timed Out'
                            : 'Submitted'}
                      </span>
                    </td>
                    <td>
                      {a.status === 'in_progress' ? '—' : `${a.score}/${a.total_marks}`}
                    </td>
                    <td>{a.status === 'in_progress' ? '—' : `${a.percentage}%`}</td>
                    <td>{a.status === 'in_progress' ? 'Active' : formatDuration(a.duration_seconds)}</td>
                    <td>{formatDate(a.started_at)}</td>
                    <td>
                      {a.status === 'in_progress' ? (
                        <button
                          type="button"
                          className="btn sm primary"
                          onClick={() => navigate(`/student/quiz/${a.attempt_id}`)}
                        >
                          <PlayCircle size={14} /> Resume
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn sm soft"
                          onClick={() => navigate(`/student/quiz/${a.attempt_id}`)}
                        >
                          <Eye size={14} /> Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No quiz attempts yet"
            text="Explore published quizzes and start your first assessment."
            action={
              <Link to="/student/quizzes" className="btn primary">
                Explore Quizzes
              </Link>
            }
          />
        )}
      </Panel>
    </>
  );
}
