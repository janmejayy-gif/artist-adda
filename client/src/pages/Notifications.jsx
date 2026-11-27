import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { Badge, EmptyState, ErrorState, Loading, Pagination } from '../components/ui.jsx';
import { timeAgo } from '../lib/format.js';

const TYPE_TONE = {
  submission_update: 'accent',
  interest: 'success',
  message: 'neutral',
  proposal: 'warning',
  agreement: 'success',
  verification: 'info',
  system: 'neutral',
};

export default function Notifications() {
  const toast = useToast();
  const [data, setData] = useState({ items: [], pagination: null, unread: 0 });
  const [page, setPage] = useState('1');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get(`/notifications?page=${page}&limit=25`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const markAll = async () => {
    try {
      await api.post('/notifications/read-all');
      toast.success('All notifications marked as read');
      await load();
    } catch (requestError) {
      toast.error('Could not update', requestError.message);
    }
  };

  const markOne = async (notification) => {
    if (notification.read) return;
    try {
      await api.post(`/notifications/${notification.id}/read`);
      setData((current) => ({
        ...current,
        unread: Math.max(current.unread - 1, 0),
        items: current.items.map((item) =>
          item.id === notification.id ? { ...item, read: true } : item,
        ),
      }));
    } catch {
      /* non-critical */
    }
  };

  return (
    <div className="container" style={{ maxWidth: 860 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Notifications</span>
          <h1>What changed</h1>
          <p>Review decisions, interest, proposals and platform messages land here — and by email.</p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn btn-secondary" onClick={markAll} disabled={!data.unread}>
            Mark all read {data.unread ? `(${data.unread})` : ''}
          </button>
        </div>
      </div>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading notifications" />
      ) : data.items.length ? (
        <>
          <div className="stack-sm">
            {data.items.map((notification) => (
              <article
                key={notification.id}
                className="panel"
                style={{
                  borderColor: notification.read ? 'var(--border)' : 'var(--accent-line)',
                  background: notification.read ? 'var(--surface-raised)' : 'var(--accent-soft)',
                }}
              >
                <div className="panel-body" style={{ padding: 'var(--space-4)' }}>
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 'var(--space-2)' }}>
                        <Badge tone={TYPE_TONE[notification.type] || 'neutral'} plain>
                          {notification.type.replace('_', ' ')}
                        </Badge>
                        <span className="field-hint">{timeAgo(notification.createdAt)}</span>
                      </div>
                      <strong style={{ display: 'block', marginTop: '0.375rem', fontSize: 'var(--text-sm)' }}>
                        {notification.title}
                      </strong>
                      {notification.body ? (
                        <p className="text-sm text-muted" style={{ margin: '0.25rem 0 0' }}>
                          {notification.body}
                        </p>
                      ) : null}
                    </div>
                    <div className="row row-tight">
                      {notification.link ? (
                        <Link
                          to={notification.link}
                          className="btn btn-sm btn-secondary"
                          onClick={() => markOne(notification)}
                        >
                          Open
                        </Link>
                      ) : null}
                      {!notification.read ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => markOne(notification)}
                        >
                          Mark read
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={(next) => setPage(String(next))} />
        </>
      ) : (
        <EmptyState
          title="Nothing yet"
          description="When a label reviews your submission, sends a proposal, or the platform updates your account, it appears here."
        />
      )}
    </div>
  );
}
