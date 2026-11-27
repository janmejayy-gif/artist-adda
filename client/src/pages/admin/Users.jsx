import { useCallback, useEffect, useState } from 'react';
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
  TextInput,
} from '../../components/ui.jsx';
import { formatDate } from '../../lib/format.js';

export default function AdminUsers() {
  const toast = useToast();
  const [data, setData] = useState({ items: [], pagination: null });
  const [filters, setFilters] = useState({ q: '', role: '', status: '', page: '1' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: filters.page, limit: '20' });
      if (filters.q) params.set('q', filters.q);
      if (filters.role) params.set('role', filters.role);
      if (filters.status) params.set('status', filters.status);
      setData(await api.get(`/admin/users?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (user, status) => {
    setBusy(true);
    try {
      await api.patch(`/admin/users/${user.id}`, { status, reason: status === 'suspended' ? reason : undefined });
      toast.success(status === 'suspended' ? 'Account suspended' : 'Account reactivated');
      setTarget(null);
      setReason('');
      await load();
    } catch (requestError) {
      toast.error('Could not update account', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">People</span>
          <h1>User management</h1>
          <p>Suspending an account signs it out everywhere and blocks login until reactivated.</p>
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
          <label className="visually-hidden" htmlFor="user-q">
            Search people
          </label>
          <TextInput id="user-q" name="q" defaultValue={filters.q} placeholder="Search name or email" />
        </div>
        <Select
          aria-label="Role"
          value={filters.role}
          onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value, page: '1' }))}
        >
          <option value="">All roles</option>
          <option value="artist">Artists</option>
          <option value="label">Labels</option>
          <option value="admin">Admins</option>
        </Select>
        <Select
          aria-label="Status"
          value={filters.status}
          onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: '1' }))}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </Select>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading people" />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Role</th>
                  <th>Profile</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{user.name}</div>
                      <div className="field-hint">{user.email}</div>
                    </td>
                    <td>
                      <Badge tone={user.role === 'admin' ? 'accent' : 'neutral'}>{user.role}</Badge>
                    </td>
                    <td>
                      {user.profile ? (
                        <span className="text-sm">
                          {user.profile.name}
                          {user.profile.kind === 'label' ? (
                            <span className="field-hint">
                              {' '}
                              · {user.profile.verified ? 'verified' : 'unverified'}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="field-hint">—</span>
                      )}
                    </td>
                    <td className="field-hint">{formatDate(user.createdAt)}</td>
                    <td>
                      {user.status === 'suspended' ? (
                        <Badge tone="danger">suspended</Badge>
                      ) : (
                        <Badge tone="success">active</Badge>
                      )}
                    </td>
                    <td>
                      <div className="row row-tight" style={{ justifyContent: 'flex-end' }}>
                        {user.status === 'suspended' ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => update(user, 'active')}
                            disabled={busy}
                          >
                            Reinstate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setTarget(user)}
                            disabled={busy}
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.items.length ? <p className="field-hint mt-4">No accounts match those filters.</p> : null}
          <Pagination
            pagination={data.pagination}
            onPage={(page) => setFilters((current) => ({ ...current, page: String(page) }))}
          />
        </>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Suspend ${target?.name || 'account'}?`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={() => update(target, 'suspended')} disabled={busy}>
              Suspend account
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">
          The account is signed out immediately and cannot sign in until reinstated. A suspension notice is
          added to their notifications.
        </p>
        <Field label="Reason (shown to the account)" htmlFor="reason">
          <TextArea
            id="reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Repeated copyright reports."
          />
        </Field>
      </Modal>
    </div>
  );
}
