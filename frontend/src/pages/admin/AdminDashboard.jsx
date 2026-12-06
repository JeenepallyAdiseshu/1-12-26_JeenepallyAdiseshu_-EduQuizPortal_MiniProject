import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Database,
  FileBarChart2,
  PlusCircle,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { EmptyState, LoadingState, MetricCard, PageHead, Panel, formatDate } from '../../components/UI';
import { api, extractErrorMessage } from '../../lib/api';

export function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getAdminAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard statistics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingState text="Loading real-time platform overview..." />;

  const summary = data?.summary || {
    total_students: 0,
    total_quizzes: 0,
    total_questions: 0,
    total_attempts: 0,
    average_score: 0,
  };
  const recent = data?.recent_activity || [];

  return (
    <>
      <PageHead
        tag="ADMIN WORKSPACE"
        title="Dashboard Overview"
        desc="Live platform metrics, recent student attempts, and assessment management shortcuts."
        action={
          <Link to="/admin/ai-generator" className="btn primary">
            <Sparkles size={15} />
            AI Quiz Generator
          </Link>
        }
      />

      {error && (
        <div className="form-error" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <div className="stats-grid four">
        <MetricCard
          label="Registered Students"
          value={summary.total_students}
          sub={`${summary.active_participants || 0} active test-takers`}
          icon={<Users size={18} />}
        />
        <MetricCard
          label="Total Quizzes"
          value={summary.total_quizzes}
          sub={`${summary.published_quizzes || 0} published`}
          icon={<ClipboardList size={18} />}
        />
        <MetricCard
          label="Question Bank"
          value={summary.total_questions}
          sub="Reusable MCQ & T/F items"
          icon={<Database size={18} />}
        />
        <MetricCard
          label="Quiz Attempts"
          value={summary.total_attempts}
          sub={`Avg score: ${summary.average_score}%`}
          icon={<TrendingUp size={18} />}
        />
      </div>

      <div className="grid-2">
        <Panel title="Quick Actions" subtitle="Manage your assessment platform">
          <div className="quick-grid">
            <Link to="/admin/questions" className="quick-tile">
              <div className="quick-tile-icon">
                <PlusCircle size={18} />
              </div>
              <b>Question Bank</b>
              <small>Add, edit, search & filter questions</small>
            </Link>
            <Link to="/admin/quizzes" className="quick-tile">
              <div className="quick-tile-icon">
                <ClipboardList size={18} />
              </div>
              <b>Manage Quizzes</b>
              <small>Create, configure & publish quizzes</small>
            </Link>
            <Link to="/admin/analytics" className="quick-tile">
              <div className="quick-tile-icon">
                <BarChart3 size={18} />
              </div>
              <b>Analytics</b>
              <small>Charts & pass/fail trends</small>
            </Link>
            <Link to="/admin/reports" className="quick-tile">
              <div className="quick-tile-icon">
                <FileBarChart2 size={18} />
              </div>
              <b>Export Reports</b>
              <small>Generate CSV & printable reports</small>
            </Link>
          </div>
        </Panel>

        <Panel
          title="Recent Student Activity"
          subtitle="Latest submitted assessments from Supabase"
          action={
            <Link to="/admin/students" className="text-link">
              View all students →
            </Link>
          }
        >
          {recent.length ? (
            recent.slice(0, 6).map((item) => (
              <div className="list-row" key={item.attempt_id}>
                <div
                  className="metric-icon"
                  style={{ background: 'var(--success-bg)', color: 'var(--success)' }}
                >
                  <CheckCircle2 size={16} />
                </div>
                <div className="list-main">
                  <b>
                    {item.student_name} · {item.quiz_title}
                  </b>
                  <small>
                    {item.subject} · {formatDate(item.submitted_at)}
                  </small>
                </div>
                <span className={`pill ${item.percentage >= 60 ? 'good' : 'warn'}`}>
                  {item.percentage}%
                </span>
              </div>
            ))
          ) : (
            <EmptyState
              title="No quiz attempts recorded yet"
              text="Once students complete published quizzes, their scores and activity will appear here."
            />
          )}
        </Panel>
      </div>
    </>
  );
}
