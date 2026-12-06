import React, { useEffect, useState } from 'react';
import { Download, FileBarChart2, Loader2, Plus, Printer } from 'lucide-react';
import { EmptyState, LoadingState, PageHead, Panel, formatDate } from '../../components/UI';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

export function ReportsPage() {
  const { notify } = useToast();
  const [reports, setReports] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [title, setTitle] = useState('Monthly Assessment Summary Report');
  const [quizId, setQuizId] = useState('');
  const [summaryNote, setSummaryNote] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getReports(),
      api.getQuizzes({ include_unpublished: true }),
      api.getAdminAnalytics(),
    ])
      .then(([reps, qzs, ana]) => {
        if (!active) return;
        setReports(reps);
        setQuizzes(qzs);
        setAnalytics(ana);
      })
      .catch((err) => {
        if (active) notify(extractErrorMessage(err, 'Failed to load reports.'), 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const handleSaveReport = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await api.createReport({
        title: title.trim() || 'Assessment Performance Report',
        quiz_id: quizId || null,
        summary: summaryNote.trim(),
      });
      setReports((prev) => [created, ...prev]);
      setSummaryNote('');
      notify('Snapshot report saved to database.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to generate report.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const blob = await api.downloadCsvReport(quizId || null);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'eduquiz-performance-report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      notify('CSV report downloaded.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to download CSV report.'), 'error');
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  if (loading) return <LoadingState text="Loading assessment reports..." />;

  const summary = analytics?.summary || {};

  return (
    <>
      <PageHead
        tag="REPORTING & EXPORTS"
        title="Reports"
        desc="Generate assessment snapshots, download CSV spreadsheets, or print PDF summaries."
        action={
          <div style={{ display: 'flex', gap: 10 }} className="no-print">
            <button type="button" className="btn secondary" onClick={handlePrintPdf}>
              <Printer size={15} /> Print / Save PDF
            </button>
            <button type="button" className="btn primary" onClick={handleDownloadCsv}>
              <Download size={15} /> Export CSV
            </button>
          </div>
        }
      />

      <div className="grid-split">
        <Panel title="Generate Report Snapshot" subtitle="Store an official report record in Supabase" className="no-print">
          <form className="form-grid" style={{ gridTemplateColumns: '1fr' }} onSubmit={handleSaveReport}>
            <label className="field">
              <span className="field-label">Report Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Scope / Quiz Filter (for CSV & snapshot)</span>
              <select value={quizId} onChange={(e) => setQuizId(e.target.value)}>
                <option value="">All Quizzes (Platform-wide)</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title} ({q.subject})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Notes / Summary (optional)</span>
              <textarea
                rows={3}
                value={summaryNote}
                onChange={(e) => setSummaryNote(e.target.value)}
                placeholder="Leave blank to auto-generate summary metrics..."
              />
            </label>

            <button type="submit" className="btn primary" disabled={creating}>
              {creating ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
              Save Report Snapshot
            </button>
          </form>
        </Panel>

        <Panel title="Current Live Summary" subtitle="Snapshot of live metrics ready for export">
          <div className="table-wrap">
            <table>
              <tbody>
                <tr>
                  <td><b>Registered Students</b></td>
                  <td>{summary.total_students ?? 0}</td>
                </tr>
                <tr>
                  <td><b>Total Quizzes (Published)</b></td>
                  <td>{summary.total_quizzes ?? 0} ({summary.published_quizzes ?? 0} published)</td>
                </tr>
                <tr>
                  <td><b>Total Completed Attempts</b></td>
                  <td>{summary.total_attempts ?? 0}</td>
                </tr>
                <tr>
                  <td><b>Overall Average Score</b></td>
                  <td>{summary.average_score ?? 0}%</td>
                </tr>
                <tr>
                  <td><b>Overall Pass Rate</b></td>
                  <td>{summary.pass_rate ?? 0}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel title={`Saved Reports (${reports.length})`} subtitle="Previously generated administrative reports">
        {reports.length ? (
          reports.map((rep) => (
            <div className="list-row" key={rep.id}>
              <div className="metric-icon">
                <FileBarChart2 size={18} />
              </div>
              <div className="list-main">
                <b>{rep.title}</b>
                <small>{rep.summary}</small>
              </div>
              <span className="pill neutral">{formatDate(rep.generated_at)}</span>
            </div>
          ))
        ) : (
          <EmptyState
            title="No saved report snapshots yet"
            text="Click 'Save Report Snapshot' to archive a report, or click 'Export CSV' to download attempt records immediately."
          />
        )}
      </Panel>
    </>
  );
}
