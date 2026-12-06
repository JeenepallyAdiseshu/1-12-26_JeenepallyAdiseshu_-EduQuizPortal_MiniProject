import React, { useEffect, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import { Avatar, EmptyState, LoadingState, PageHead, Panel } from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function LeaderboardPage() {
  const { profile } = useAuth();
  const { notify } = useToast();

  const [subject, setSubject] = useState('All');
  const [subjects, setSubjects] = useState(['All']);
  const [entries, setEntries] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getSubjects(), api.getQuizzes()])
      .then(([subs, qzs]) => {
        const names = Array.from(
          new Set([
            ...(subs || []).map((s) => s.name),
            ...(qzs || []).map((q) => q.subject),
          ])
        ).filter(Boolean);
        setSubjects(['All', ...names]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getLeaderboard(subject)
      .then((res) => {
        if (!active) return;
        setEntries(res.leaderboard || []);
        setMyRank(res.current_user_rank || null);
      })
      .catch((err) => {
        if (active) notify(extractErrorMessage(err, 'Failed to load leaderboard.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subject, notify]);

  return (
    <>
      <PageHead
        tag="TOP PERFORMERS"
        title="Leaderboard"
        desc="Live rankings calculated from real completed quiz attempts in Supabase."
        action={
          <select
            className="select"
            style={{ width: 200 }}
            value={subject}
            onChange={(e) => {
              setLoading(true);
              setSubject(e.target.value);
            }}
          >
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub === 'All' ? 'All Subjects' : sub}
              </option>
            ))}
          </select>
        }
      />

      {myRank && (
        <div className="ai-banner">
          <div className="ai-banner-icon">
            <Trophy size={20} />
          </div>
          <div>
            <b style={{ display: 'block', fontSize: 15 }}>
              Your Current Standing: Rank #{myRank.rank}
            </b>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Average Score: <b>{myRank.average_percentage}%</b> across {myRank.attempts_count}{' '}
              attempt(s) · Best Score: {myRank.best_percentage}%
            </p>
          </div>
        </div>
      )}

      <Panel
        title="Top Performing Students"
        subtitle={
          subject === 'All'
            ? 'Overall leaderboard across all published quizzes'
            : `Rankings for ${subject}`
        }
        action={<Award size={18} color="var(--primary)" />}
      >
        {loading ? (
          <LoadingState text="Loading leaderboard rankings..." />
        ) : entries.length ? (
          entries.map((row) => {
            const isMe = row.student_id === profile?.id;
            return (
              <div className={`leader-row ${isMe ? 'highlight' : ''}`} key={row.student_id}>
                <span className={`rank-badge ${row.rank <= 3 ? `rank-${row.rank}` : ''}`}>
                  #{row.rank}
                </span>
                <Avatar name={row.full_name} />
                <div className="list-main">
                  <b>
                    {row.full_name}{' '}
                    {isMe && <span className="pill purple" style={{ marginLeft: 6 }}>You</span>}
                  </b>
                  <small>
                    {row.attempts_count} attempt(s) · Best: {row.best_percentage}%
                  </small>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <b style={{ fontSize: 16, color: 'var(--primary-dark)' }}>
                    {row.average_percentage}%
                  </b>
                  <small style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>
                    Avg score
                  </small>
                </div>
              </div>
            );
          })
        ) : (
          <EmptyState
            title="No rankings yet"
            text="Complete a quiz in this category to become the first student on the leaderboard!"
          />
        )}
      </Panel>
    </>
  );
}
