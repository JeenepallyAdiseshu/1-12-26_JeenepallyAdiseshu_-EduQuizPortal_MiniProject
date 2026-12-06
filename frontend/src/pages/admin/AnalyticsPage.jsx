import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, ClipboardList, TrendingUp, Users } from 'lucide-react';
import { EmptyState, LoadingState, MetricCard, PageHead, Panel } from '../../components/UI';
import { api, extractErrorMessage } from '../../lib/api';

const PIE_COLORS = ['#1f8f61', '#c73c49'];

export function AnalyticsPage() {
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
        if (active) setError(extractErrorMessage(err, 'Failed to load analytics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingState text="Computing real-time analytics..." />;

  const summary = data?.summary || {};
  const passFailData = [
    { name: 'Passed', value: summary.pass_count || 0 },
    { name: 'Needs Improvement', value: summary.fail_count || 0 },
  ];
  const hasAttempts = (summary.total_attempts || 0) > 0;

  return (
    <>
      <PageHead
        tag="PERFORMANCE INSIGHTS"
        title="Platform Analytics"
        desc="Visual breakdown of quiz attempts, subject performance, difficulty trends, and pass/fail rates."
      />

      {error && (
        <div className="form-error" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <div className="stats-grid four">
        <MetricCard
          label="Total Attempts"
          value={summary.total_attempts ?? 0}
          sub={`${summary.active_participants ?? 0} participating students`}
          icon={<ClipboardList size={18} />}
        />
        <MetricCard
          label="Average Score"
          value={`${summary.average_score ?? 0}%`}
          sub="Across all completed quizzes"
          icon={<TrendingUp size={18} />}
        />
        <MetricCard
          label="Pass Rate"
          value={`${summary.pass_rate ?? 0}%`}
          sub={`${summary.pass_count ?? 0} passed · ${summary.fail_count ?? 0} below pass`}
          icon={<CheckCircle2 size={18} />}
        />
        <MetricCard
          label="Student Participation"
          value={`${summary.active_participants ?? 0}/${summary.total_students ?? 0}`}
          sub="Students with >= 1 attempt"
          icon={<Users size={18} />}
        />
      </div>

      {!hasAttempts ? (
        <Panel title="No Assessment Data Yet" subtitle="Charts populate automatically once students submit quizzes">
          <EmptyState
            title="Waiting for student quiz attempts"
            text="Publish a quiz and have a student attempt it to see Recharts visualizations of scores, pass/fail ratios, and subject performance."
          />
        </Panel>
      ) : (
        <>
          <div className="grid-2">
            <Panel title="Subject-Wise Average Score (%)" subtitle="Comparison across curriculum subjects">
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={data.subject_performance || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eceef4" />
                    <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="average_score" name="Avg Score (%)" fill="#6658d8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel title="Pass vs. Needs Improvement" subtitle="Based on each quiz's pass threshold">
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={passFailData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={4}
                      label
                    >
                      {passFailData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <div className="grid-2">
            <Panel title="Quiz-Wise Performance" subtitle="Average percentage per published quiz">
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={data.quiz_performance || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eceef4" />
                    <XAxis dataKey="quiz" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="average_score" name="Avg Score (%)" fill="#8070e7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel title="Difficulty-Wise Performance" subtitle="How students score by difficulty level">
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={data.difficulty_performance || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eceef4" />
                    <XAxis dataKey="difficulty" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="average_score" name="Avg Score (%)" fill="#1f8f61" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel
            title="Performance Trend Over Time"
            subtitle="Daily average score across recent submissions"
            action={<Award size={18} color="var(--primary)" />}
          >
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <AreaChart data={data.performance_trends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eceef4" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="average_score"
                    name="Avg Score (%)"
                    stroke="#6658d8"
                    fill="#efedff"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
