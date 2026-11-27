import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { AdminTabs } from '../../components/AdminTabs.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Badge,
  ErrorState,
  Loading,
  Pagination,
  Select,
  StatusBadge,
  TextInput,
} from '../../components/ui.jsx';
import { formatDate } from '../../lib/format.js';

const STATUSES = ['', 'SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'LABEL_INTERESTED', 'NEGOTIATION', 'REJECTED', 'CLOSED'];

export default function AdminSubmissions() {
  const toast = useToast();
  const [data, setData] = useState({ items: [], pagination: null });
  const [filters, setFilters] = useState({ q: '', status: '', page: '1' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: filters.page, limit: '20' });
      if (filters.q) params.set('q', filters.q);
      if (filters.status) params.set('status', filters.status);
      setData(await api.get(`/admin/submissions?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const moderate = async (submission, action) => {
    setBusyId(submission.id);
    try {
      await api.post(`/admin/submissions/${submission.id}/moderate`, { action });
      toast.success(action === 'approve' ? 'Approved' : 'Rejected and removed from the feed');
      await load();
    } catch (requestError) {
      toast.error('Moderation failed', requestError.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Moderation</span>
          <h1>Every submission</h1>
          <p>Platform-wide view. Rejecting a submission closes it for review and notifies the artist.</p>
        </div>
      </div>

      <AdminTabs />

      <form
        className="filter-bar"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setFilters((current) => ({ ...current, q: String(form.get('q') || '').trim(), page: '1' }));
        }}
      >
        <div className="filter-search">
          <label className="visually-hidden" htmlFor="sub-q">
            Search submissions
          </label>
          <TextInput id="sub-q" name="q" defaultValue={filters.q} placeholder="Search song or artist" />
        </div>
        <Select
          aria-label="Status"
          value={filters.status}
          onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: '1' }))}
        >
          <option value="">All statuses</option>
          {STATUSES.filter(Boolean).map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </Select>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading submissions" />
      ) : data.items.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Song</th>
                  <th>Artist</th>
                  <th>Genre</th>
                  <th>Status</th>
                  <th>Signals</th>
                  <th>Submitted</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link to={`/submissions/${item.id}`} style={{ color: 'var(--text)' }}>
                        <strong>{item.title}</strong>
                      </Link>
                      <div className="field-hint">
                        {item.category} · {item.visibility.replace('_', ' ')}
                        {item.hasAudio ? '' : ' · no audio'}
                      </div>
                    </td>
                    <td className="field-hint">{item.artistStageName}</td>
                    <td className="field-hint">
                      {item.genre} · {item.language}
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                      {item.isModerated ? (
                        <div className="mt-2">
                          <Badge tone="success" plain>
                            moderated
                          </Badge>
                        </div>
                      ) : null}
                    </td>
                    <td className="field-hint">
                      {item.stats.views} views · {item.stats.interests} interested
                    </td>
                    <td className="field-hint">{formatDate(item.submittedAt)}</td>
                    <td>
                      <div className="row row-tight" style={{ justifyContent: 'flex-end' }}>
                        <Link to={`/submissions/${item.id}`} className="btn btn-sm btn-secondary">
                          Open
                        </Link>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => moderate(item, 'reject')}
                          disabled={busyId === item.id || item.status === 'CLOSED'}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            pagination={data.pagination}
            onPage={(page) => setFilters((current) => ({ ...current, page: String(page) }))}
          />
        </>
      ) : (
        <p className="field-hint">No submissions match that filter.</p>
      )}
    </div>
  );
}
