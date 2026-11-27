import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { AdminTabs } from '../../components/AdminTabs.jsx';
import { ErrorState, Loading, Pagination, TextInput } from '../../components/ui.jsx';
import { formatDate } from '../../lib/format.js';

export default function AdminAudit() {
  const [data, setData] = useState({ items: [], pagination: null });
  const [filters, setFilters] = useState({ action: '', page: '1' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: filters.page, limit: '40' });
      if (filters.action) params.set('action', filters.action);
      setData(await api.get(`/admin/audit-logs?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Audit</span>
          <h1>Everything that changed</h1>
          <p>
            Append-only trail of sign-ins, submissions, reviews, verifications, agreements and settings
            changes.
          </p>
        </div>
      </div>

      <AdminTabs />

      <form
        className="filter-bar"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setFilters({ action: String(form.get('action') || '').trim(), page: '1' });
        }}
      >
        <div className="filter-search">
          <label className="visually-hidden" htmlFor="action-q">
            Filter by action prefix
          </label>
          <TextInput
            id="action-q"
            name="action"
            defaultValue={filters.action}
            placeholder="Filter by action, e.g. admin.label or agreement"
          />
        </div>
        <button type="submit" className="btn btn-primary">
          Filter
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading audit log" />
      ) : data.items.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((entry) => (
                  <tr key={entry.id}>
                    <td className="field-hint nowrap">{formatDate(entry.createdAt, { withTime: true })}</td>
                    <td>
                      <span className="mono" style={{ fontSize: '0.75rem' }}>
                        {entry.action}
                      </span>
                    </td>
                    <td className="field-hint">{entry.actorEmail || entry.actorRole}</td>
                    <td className="field-hint">{entry.entityType || '—'}</td>
                    <td className="field-hint">
                      {entry.meta ? (
                        <span className="mono" style={{ fontSize: '0.6875rem' }}>
                          {JSON.stringify(entry.meta).slice(0, 120)}
                        </span>
                      ) : (
                        '—'
                      )}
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
        <p className="field-hint">No audit entries match that filter.</p>
      )}
    </div>
  );
}
