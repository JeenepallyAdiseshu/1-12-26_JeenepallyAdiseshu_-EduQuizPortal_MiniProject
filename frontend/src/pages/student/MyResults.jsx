import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, CheckCircle2, Eye, TrendingUp } from 'lucide-react';
import {
  EmptyState,
  LoadingState,
  MetricCard,
  PageHead,
  Panel,
  formatDate,
  formatDuration,
} from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function MyResults() {
  const { notify } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getMyResults()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) notify(extractErrorMessage(err, 'Failed to load results.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  if (loading) return <LoadingState text="Loading your assessment results..." />;

  const results = data?.results || [];
  const summary = data?.summary || {};
  const subjects = data?.subject_breakdown || [];

  return (
    <>
      <PageHead
        tag="PERFORMANCE HISTORY"
        title="My Results"
        desc="Review your evaluated scores, subject-wise strengths, and detailed answer explanations."
      />

      <div className="stats-grid four">
        <MetricCard
          label="Quizzes Completed"
          value={summary.completed_count ?? 0}
          icon={<CheckCircle2 size={18} />}
        />
        <MetricCard
          label="Average Score"
          value={`${summary.average_score ?? 0}%`}
          icon={<TrendingUp size={18} />}
        />
        <MetricCard
          label="Best Score"
          value={`${summary.best_score ?? 0}%`}
          icon={<Award size={18} />}
        />
        <MetricCard
          label="Passed Quizzes"
          value={summary.passed_count ?? 0}
          icon={<CheckCircle2 size={18} />}
        />
      </div>

      {subjects.length > 0 && (
        <Panel title="Subject-Wise Performance" subtitle="Your average percentage by subject">
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={subjects}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eceef4" />
                <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="average_score" name="Average (%)" fill="#6658d8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      <Panel title="Evaluated Quiz Results" subtitle="Click Review to inspect question-level feedback">
        {results.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Quiz</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Marks</th>
                  <th>Percentage</th>
                  <th>Time Taken</th>
                  <th>Outcome</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.attempt_id}>
                    <td>
                      <b>{r.quiz_title}</b>
                    </td>
                    <td>{r.subject}</td>
                    <td>{formatDate(r.submitted_at)}</td>
                    <td>
                      {r.score}/{r.total_marks}
                    </td>
                    <td>
                      <b>{r.percentage}%</b>
                    </td>
                    <td>{formatDuration(r.duration_seconds)}</td>
                    <td>
                      <span className={`pill ${r.passed ? 'good' : 'warn'}`}>
                        {r.passed ? 'Passed' : 'Needs Review'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn sm soft"
                        onClick={() => navigate(`/student/quiz/${r.attempt_id}`)}
                      >
                        <Eye size={14} /> View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No completed results yet"
            text="Complete your first quiz and your evaluated results will appear here."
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
