import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { AdminTabs } from '../../components/AdminTabs.jsx';
import { BarChart, Distribution, StatusColumns } from '../../components/charts.jsx';
import { ErrorState, Loading } from '../../components/ui.jsx';
import { formatDate, timeAgo } from '../../lib/format.js';

const STATUS_ORDER = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'LABEL_INTERESTED', 'NEGOTIATION', 'REJECTED', 'CLOSED'];

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .get('/admin/stats')
      .then(setData)
      .catch(setError);
  }, []);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Platform overview</span>
          <h1>The state of the adda</h1>
          <p>Everything here is computed from the database, with no estimated or placeholder figures.</p>
        </div>
        {data ? (
          <div className="page-head-actions">
            <span className="pill-count">{data.totals.openReports} open reports</span>
            <span className="pill-count">{data.totals.pendingLabelVerifications} pending labels</span>
          </div>
        ) : null}
      </div>

      <AdminTabs />

      {error ? <ErrorState error={error} /> : null}
      {!data ? (
        <Loading rows={4} label="Loading platform statistics" />
      ) : (
        <>
          <div className="metric-grid">
            <div className="metric">
              <span className="metric-label">Artists</span>
              <span className="metric-value">{data.totals.artists}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Labels</span>
              <span className="metric-value">{data.totals.labels}</span>
              <span className="metric-hint">{data.totals.pendingLabelVerifications} awaiting verification</span>
            </div>
            <div className="metric">
              <span className="metric-label">Songs</span>
              <span className="metric-value">{data.totals.songs}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Submissions</span>
              <span className="metric-value">{data.totals.submissions}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Reviews</span>
              <span className="metric-value">{data.totals.reviews}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Active agreements</span>
              <span className="metric-value">{data.totals.agreements}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Suspended</span>
              <span className="metric-value">{data.totals.suspended}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Open reports</span>
              <span className="metric-value">{data.totals.openReports}</span>
            </div>
          </div>

          <div className="split">
            <div className="stack-lg">
              <section className="panel">
                <div className="panel-header">
                  <h2 className="mono-label" style={{ margin: 0 }}>
                    Submissions by status
                  </h2>
                </div>
                <div className="panel-body">
                  <StatusColumns counts={data.statusBreakdown} order={STATUS_ORDER} />
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2 className="mono-label" style={{ margin: 0 }}>
                    Submissions per month
                  </h2>
                  <span className="field-hint">last six months</span>
                </div>
                <div className="panel-body">
                  <BarChart data={data.monthlySubmissions} emptyLabel="No submissions recorded yet." />
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2 className="mono-label" style={{ margin: 0 }}>
                    Genre distribution
                  </h2>
                </div>
                <div className="panel-body">
                  <Distribution
                    data={data.genreBreakdown.map((row) => ({ label: row.genre, count: row.count }))}
                    emptyLabel="No submissions recorded yet."
                  />
                </div>
              </section>
            </div>

            <aside className="stack">
              <div className="panel">
                <div className="panel-header">
                  <h2 className="mono-label" style={{ margin: 0 }}>
                    Most active labels
                  </h2>
                </div>
                <div className="panel-body">
                  {data.topLabels.length ? (
                    <ul className="stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {data.topLabels.map((label) => (
                        <li key={label.labelId} className="row-between">
                          <span className="text-sm truncate">{label.name}</span>
                          <span className="field-hint">
                            {label.reviews} reviews · {label.interests} interested
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="field-hint" style={{ marginBottom: 0 }}>
                      No label activity yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h2 className="mono-label" style={{ margin: 0 }}>
                    Recent audit entries
                  </h2>
                  <Link to="/admin/audit" className="text-sm">
                    Full log
                  </Link>
                </div>
                <div className="panel-body">
                  {data.recentAudit.length ? (
                    <ul className="stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {data.recentAudit.map((entry) => (
                        <li key={entry.id}>
                          <div className="row-between">
                            <span className="mono" style={{ fontSize: '0.6875rem' }}>
                              {entry.action}
                            </span>
                            <span className="field-hint">{timeAgo(entry.createdAt)}</span>
                          </div>
                          <span className="field-hint">
                            {entry.actorEmail || entry.actorRole} · {entry.entityType || '—'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="field-hint" style={{ marginBottom: 0 }}>
                      No audit entries yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h2 className="mono-label" style={{ margin: 0 }}>
                    Needs attention
                  </h2>
                </div>
                <div className="panel-body stack-sm">
                  <Link to="/admin/labels" className="row-between text-sm">
                    <span>Label verification queue</span>
                    <span className="pill-count">{data.totals.pendingLabelVerifications}</span>
                  </Link>
                  <Link to="/admin/reports" className="row-between text-sm">
                    <span>Abuse reports</span>
                    <span className="pill-count">{data.totals.openReports}</span>
                  </Link>
                  <Link to="/admin/submissions" className="row-between text-sm">
                    <span>Moderation queue</span>
                    <span className="pill-count">{data.statusBreakdown.SUBMITTED || 0}</span>
                  </Link>
                </div>
              </div>

              <p className="footer-note">
                Platform started tracking on {formatDate(data.recentAudit[0]?.createdAt || new Date())}. All
                counts are live.
              </p>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
