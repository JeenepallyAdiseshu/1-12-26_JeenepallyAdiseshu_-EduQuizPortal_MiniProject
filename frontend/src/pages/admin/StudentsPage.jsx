import React, { useEffect, useState } from 'react';
import { Eye, Search, Users, X } from 'lucide-react';
import { Avatar, EmptyState, LoadingState, PageHead, Panel, formatDate, formatDuration } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function StudentsPage() {
  const { notify } = useToast();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api
        .getStudents(search)
        .then((rows) => {
          if (active) setStudents(rows);
        })
        .catch((err) => {
          if (active) notify(extractErrorMessage(err, 'Failed to load students.'), 'error');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, notify]);

  const openStudentDetail = async (studentId) => {
    setDetailLoading(true);
    setDetail({ loading: true });
    try {
      const res = await api.getStudentDetail(studentId);
      setDetail(res);
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to load student performance history.'), 'error');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <>
      <PageHead
        tag="USER MANAGEMENT"
        title="Registered Students"
        desc="Search student accounts, monitor quiz attempts, and review individual performance history."
      />

      <Panel
        title={`Student Directory (${students.length})`}
        subtitle="Real-time profiles and score averages from Supabase"
        action={
          <div className="search-input-wrap" style={{ width: 280 }}>
            <Search size={16} />
            <input
              className="input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
            />
          </div>
        }
      >
        {loading ? (
          <LoadingState text="Loading registered students..." />
        ) : students.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Email</th>
                  <th>Joined</th>
                  <th>Attempts</th>
                  <th>Average Score</th>
                  <th>Last Activity</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={s.full_name} />
                        <b>{s.full_name}</b>
                      </div>
                    </td>
                    <td>{s.email}</td>
                    <td>{formatDate(s.created_at)}</td>
                    <td>{s.attempts_count}</td>
                    <td>
                      <span className={`pill ${s.average_score >= 60 ? 'good' : 'neutral'}`}>
                        {s.average_score}%
                      </span>
                    </td>
                    <td>{formatDate(s.last_activity)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn sm soft"
                        onClick={() => openStudentDetail(s.id)}
                      >
                        <Eye size={14} /> View History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No students found"
            text="Registered student accounts will appear here automatically after sign-up."
          />
        )}
      </Panel>

      {detail && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal wide">
            {detailLoading || detail.loading ? (
              <LoadingState text="Loading student profile & attempts..." />
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Avatar name={detail.student?.full_name} size="lg" />
                    <div>
                      <h2 style={{ fontSize: 20 }}>{detail.student?.full_name}</h2>
                      <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{detail.student?.email}</p>
                    </div>
                  </div>
                  <button type="button" className="btn sm secondary" onClick={() => setDetail(null)}>
                    <X size={15} />
                  </button>
                </div>

                <div className="stats-grid three" style={{ marginBottom: 18 }}>
                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Completed Attempts</span>
                      <Users size={16} color="var(--primary)" />
                    </div>
                    <div className="metric-value">{detail.stats?.total_attempts ?? 0}</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Average Score</span>
                    </div>
                    <div className="metric-value">{detail.stats?.average_score ?? 0}%</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-top">
                      <span>Best Score</span>
                    </div>
                    <div className="metric-value">{detail.stats?.best_score ?? 0}%</div>
                  </div>
                </div>

                {detail.attempts?.length ? (
                  <div className="table-wrap" style={{ maxHeight: 300 }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Quiz</th>
                          <th>Subject</th>
                          <th>Score</th>
                          <th>Percentage</th>
                          <th>Time</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.attempts.map((att) => (
                          <tr key={att.attempt_id}>
                            <td>
                              <b>{att.quiz_title}</b>
                            </td>
                            <td>{att.subject}</td>
                            <td>
                              {att.score}/{att.total_marks}
                            </td>
                            <td>
                              <span className={`pill ${att.percentage >= 60 ? 'good' : 'warn'}`}>
                                {att.percentage}%
                              </span>
                            </td>
                            <td>{formatDuration(att.duration_seconds)}</td>
                            <td>{formatDate(att.submitted_at || att.started_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    title="No quiz attempts yet"
                    text="This student has not attempted any quizzes yet."
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
