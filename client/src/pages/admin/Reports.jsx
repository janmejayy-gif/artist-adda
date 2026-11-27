import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { AdminTabs } from '../../components/AdminTabs.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Badge,
  ErrorState,
  Field,
  Loading,
  Modal,
  Pagination,
  Select,
  TextArea,
} from '../../components/ui.jsx';
import { formatDate } from '../../lib/format.js';

const STATUS_TONE = { open: 'warning', reviewing: 'accent', resolved: 'success', dismissed: 'neutral' };

export default function AdminReports() {
  const toast = useToast();
  const [data, setData] = useState({ items: [], pagination: null });
  const [filters, setFilters] = useState({ status: 'open', page: '1' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);
  const [decision, setDecision] = useState({ status: 'resolved', resolutionNote: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: filters.page, limit: '20' });
      if (filters.status) params.set('status', filters.status);
      setData(await api.get(`/admin/reports?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async () => {
    setBusy(true);
    try {
      await api.patch(`/admin/reports/${target.id}`, decision);
      toast.success('Report updated');
      setTarget(null);
      await load();
    } catch (requestError) {
      toast.error('Could not update report', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Trust &amp; safety</span>
          <h1>Abuse reports</h1>
          <p>Reports come from artists and labels. The reporter is notified when you change the status.</p>
        </div>
      </div>

      <AdminTabs />

      <div className="filter-bar">
        <Select
          aria-label="Report status"
          value={filters.status}
          onChange={(event) => setFilters({ status: event.target.value, page: '1' })}
        >
          <option value="open">Open</option>
          <option value="reviewing">Reviewing</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
          <option value="">All reports</option>
        </Select>
      </div>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={3} label="Loading reports" />
      ) : data.items.length ? (
        <>
          <div className="stack">
            {data.items.map((report) => (
              <article className="panel" key={report.id}>
                <div className="panel-body">
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 'var(--space-2)' }}>
                        <Badge tone={STATUS_TONE[report.status]}>{report.status}</Badge>
                        <Badge tone="neutral">{report.reason.replace('_', ' ')}</Badge>
                        <span className="field-hint">
                          {report.targetType} · {formatDate(report.createdAt, { withTime: true })}
                        </span>
                      </div>
                      {report.details ? (
                        <p className="text-sm mt-2" style={{ marginBottom: 0 }}>
                          {report.details}
                        </p>
                      ) : null}
                      <div className="field-hint mt-2">
                        Reported by {report.reporter?.name || 'unknown'} ({report.reporter?.role}) ·{' '}
                        <Link to={`/submissions/${report.targetId}`}>open target</Link>
                      </div>
                      {report.resolutionNote ? (
                        <p className="field-hint mt-2" style={{ marginBottom: 0 }}>
                          Resolution: {report.resolutionNote}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        setTarget(report);
                        setDecision({ status: 'resolved', resolutionNote: '' });
                      }}
                    >
                      Handle report
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <Pagination
            pagination={data.pagination}
            onPage={(page) => setFilters((current) => ({ ...current, page: String(page) }))}
          />
        </>
      ) : (
        <p className="field-hint">No reports in this state. That is the good outcome.</p>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Update report"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={resolve} disabled={busy}>
              Save
            </button>
          </>
        }
      >
        <Field label="Status" htmlFor="report-status">
          <Select
            id="report-status"
            value={decision.status}
            onChange={(event) => setDecision({ ...decision, status: event.target.value })}
          >
            <option value="reviewing">Reviewing</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
            <option value="open">Re-open</option>
          </Select>
        </Field>
        <Field label="Resolution note (sent to the reporter)" htmlFor="resolution">
          <TextArea
            id="resolution"
            value={decision.resolutionNote}
            onChange={(event) => setDecision({ ...decision, resolutionNote: event.target.value })}
            placeholder="What was checked and what action was taken."
          />
        </Field>
      </Modal>
    </div>
  );
}
