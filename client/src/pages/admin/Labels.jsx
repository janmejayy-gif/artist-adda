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
import { VerifiedIcon } from '../../components/Icons.jsx';
import { formatDate } from '../../lib/format.js';

export default function AdminLabels() {
  const toast = useToast();
  const [data, setData] = useState({ items: [], pagination: null });
  const [filters, setFilters] = useState({ q: '', verified: 'false', page: '1' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);
  const [decision, setDecision] = useState({ verified: true, note: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: filters.page, limit: '20' });
      if (filters.q) params.set('q', filters.q);
      if (filters.verified) params.set('verified', filters.verified);
      setData(await api.get(`/admin/labels?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const openDocument = async (label) => {
    try {
      const url = await api.blob(`/media/label/${label.id}/verification`);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (requestError) {
      toast.error('Could not open document', requestError.message);
    }
  };

  const decide = async () => {
    setBusy(true);
    try {
      await api.post(`/admin/labels/${target.id}/verify`, decision);
      toast.success(decision.verified ? 'Label verified' : 'Verification declined');
      setTarget(null);
      setDecision({ verified: true, note: '' });
      await load();
    } catch (requestError) {
      toast.error('Could not update verification', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Verification</span>
          <h1>Label applications</h1>
          <p>Only verified labels can stream audio or send proposals. Verify the entity, not the pitch.</p>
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
          <label className="visually-hidden" htmlFor="label-admin-q">
            Search labels
          </label>
          <TextInput id="label-admin-q" name="q" defaultValue={filters.q} placeholder="Search label name" />
        </div>
        <Select
          aria-label="Verification state"
          value={filters.verified}
          onChange={(event) => setFilters((current) => ({ ...current, verified: event.target.value, page: '1' }))}
        >
          <option value="false">Pending &amp; declined</option>
          <option value="true">Verified</option>
          <option value="">All labels</option>
        </Select>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading labels" />
      ) : data.items.length ? (
        <>
          <div className="stack">
            {data.items.map((label) => (
              <article className="panel" key={label.id}>
                <div className="panel-body">
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 'var(--space-2)' }}>
                        <h3 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>{label.labelName}</h3>
                        {label.verified ? (
                          <Badge tone="success">
                            <VerifiedIcon /> verified
                          </Badge>
                        ) : (
                          <Badge tone="warning">pending</Badge>
                        )}
                        <Badge tone="neutral">{label.labelType}</Badge>
                      </div>
                      <div className="field-hint mt-2">
                        {label.user?.name} · {label.user?.email} · registered {formatDate(label.createdAt)}
                      </div>
                      <p className="text-sm text-muted mt-2" style={{ marginBottom: 0 }}>
                        {label.about || 'No description provided.'}
                      </p>
                      <div className="row row-tight mt-4">
                        <span className="pill-count">
                          {label.hasVerificationDocument ? 'document uploaded' : 'no document'}
                        </span>
                        {label.verificationNote ? (
                          <span className="pill-count">note: {label.verificationNote}</span>
                        ) : null}
                        {label.website ? (
                          <a className="pill-count" href={label.website} target="_blank" rel="noreferrer noopener">
                            website
                          </a>
                        ) : null}
                      </div>
                    </div>
                    <div className="stack-sm" style={{ minWidth: 150 }}>
                      {label.hasVerificationDocument ? (
                        <button type="button" className="btn btn-sm btn-secondary" onClick={() => openDocument(label)}>
                          Open document
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setTarget(label);
                          setDecision({ verified: true, note: 'Documents checked.' });
                        }}
                      >
                        Review decision
                      </button>
                    </div>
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
        <p className="field-hint">No labels match that filter.</p>
      )}

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Verification — ${target?.labelName || ''}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={decide} disabled={busy}>
              Save decision
            </button>
          </>
        }
      >
        <Field label="Decision" htmlFor="verified">
          <Select
            id="verified"
            value={decision.verified ? 'true' : 'false'}
            onChange={(event) => setDecision({ ...decision, verified: event.target.value === 'true' })}
          >
            <option value="true">Verify this label</option>
            <option value="false">Decline verification</option>
          </Select>
        </Field>
        <Field label="Note to the label" htmlFor="note" optional>
          <TextArea
            id="note"
            value={decision.note}
            onChange={(event) => setDecision({ ...decision, note: event.target.value })}
            placeholder="What was checked, or what is missing."
          />
        </Field>
        <p className="field-hint" style={{ marginBottom: 0 }}>
          The label is notified by email and in-app. Declining clears their verified state immediately.
        </p>
      </Modal>
    </div>
  );
}
