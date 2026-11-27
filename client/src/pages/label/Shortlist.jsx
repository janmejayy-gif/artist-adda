import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import {
  Badge,
  EmptyState,
  ErrorState,
  Loading,
  Pagination,
  StatusBadge,
} from '../../components/ui.jsx';
import { REVIEW_LABELS, formatDate, timeAgo } from '../../lib/format.js';

const FILTERS = [
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interested', label: 'Interested' },
  { key: 'rejected', label: 'Passed' },
  { key: '', label: 'Everything reviewed' },
];

export default function LabelShortlist() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = searchParams.get('state') ?? 'shortlisted';
  const page = searchParams.get('page') || '1';
  const [data, setData] = useState({ items: [], pagination: null, counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page, limit: '20' });
      if (state) params.set('state', state);
      setData(await api.get(`/labels/me/reviews?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [state, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key) next.set('state', key);
    else next.delete('state');
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Private to your label</span>
          <h1>Shortlist &amp; decisions</h1>
          <p>
            Notes here are never shown to artists. Shortlisting records intent; interest starts a
            conversation.
          </p>
        </div>
        <div className="page-head-actions">
          <Link to="/label/browse" className="btn btn-primary">
            Back to the feed
          </Link>
        </div>
      </div>

      <div className="row row-tight mb-6">
        {FILTERS.map((filter) => (
          <button
            key={filter.label}
            type="button"
            className="tag"
            aria-pressed={state === filter.key}
            onClick={() => setFilter(filter.key)}
          >
            {filter.label}
            {data.counts?.[filter.key] ? (
              <span className="pill-count" style={{ marginLeft: 4 }}>
                {data.counts[filter.key]}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={3} label="Loading your shortlist" />
      ) : data.items.length ? (
        <>
          <div className="stack">
            {data.items.map((item) => (
              <article className="submission-card" key={item.review.id}>
                <div className="flex-1" style={{ minWidth: 0 }}>
                  <Link to={`/label/submissions/${item.submission.id}`} className="submission-title">
                    {item.submission.title}
                  </Link>
                  <div className="submission-meta">
                    <span>{item.submission.artistStageName}</span>
                    <span className="dot-sep">{item.submission.genre}</span>
                    <span className="dot-sep">{item.submission.language}</span>
                    <span className="dot-sep">reviewed {timeAgo(item.review.updatedAt)}</span>
                  </div>
                  {item.review.note ? (
                    <p className="field-hint mt-2" style={{ marginBottom: 0 }}>
                      “{item.review.note}”
                    </p>
                  ) : null}
                  {item.review.rating ? (
                    <span className="pill-count mt-2" style={{ display: 'inline-block' }}>
                      {item.review.rating}/5
                    </span>
                  ) : null}
                </div>
                <div className="row row-tight">
                  <Badge tone={item.review.state === 'shortlisted' ? 'success' : item.review.state === 'interested' ? 'accent' : 'neutral'}>
                    {REVIEW_LABELS[item.review.state] || item.review.state}
                  </Badge>
                  <StatusBadge status={item.submission.status} />
                  <Link to={`/label/submissions/${item.submission.id}`} className="btn btn-sm btn-secondary">
                    Open
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={(next) => setSearchParams({ ...Object.fromEntries(searchParams), page: String(next) })} />
        </>
      ) : (
        <EmptyState
          title={state === 'shortlisted' ? 'Nothing shortlisted yet' : 'No decisions recorded here'}
          description="Open a submission from the review feed and record a decision. Everything you do is kept private to your label — except an interest, which notifies the artist."
          action={
            <Link to="/label/browse" className="btn btn-primary">
              Browse the feed
            </Link>
          }
        />
      )}
    </div>
  );
}
