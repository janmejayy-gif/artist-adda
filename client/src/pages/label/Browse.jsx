import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import {
  Badge,
  EmptyState,
  ErrorState,
  Loading,
  Pagination,
  Select,
  StatusBadge,
  TextInput,
  SongCover,
} from '../../components/ui.jsx';
import { LockIcon, SearchIcon } from '../../components/Icons.jsx';
import { formatDate, plural } from '../../lib/format.js';

export default function LabelBrowse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [meta, setMeta] = useState({ genres: [], languages: [], categories: [] });
  const [data, setData] = useState({ items: [], pagination: null, meta: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const q = searchParams.get('q') || '';
  const genre = searchParams.get('genre') || '';
  const language = searchParams.get('language') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = searchParams.get('page') || '1';

  useEffect(() => {
    api
      .get('/discover/meta')
      .then((response) =>
        setMeta({
          genres: response.genres || [],
          languages: response.languages || [],
          categories: response.categories || [],
        }),
      )
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page, limit: '12', sort });
      if (q) params.set('q', q);
      if (genre) params.set('genre', genre);
      if (language) params.set('language', language);
      if (category) params.set('category', category);
      setData(await api.get(`/submissions?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [q, genre, language, category, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Review feed</span>
          <h1>Submissions open to your label</h1>
          <p>
            Every artist here has signed an originality declaration. Filters act on the whole feed, not just
            this page.
          </p>
        </div>
        <div className="page-head-actions">
          <Link to="/label/shortlist" className="btn btn-secondary">
            Your shortlist
          </Link>
        </div>
      </div>

      {data.meta?.canListen === false ? (
        <div className="alert alert-warning">
          <LockIcon />
          <span>
            Audio is locked until your label is verified. You can still read metadata and shortlist songs.
          </span>
        </div>
      ) : null}

      <form
        className="filter-bar"
        onSubmit={(event) => {
          event.preventDefault();
          update('q', String(new FormData(event.currentTarget).get('q') || '').trim());
        }}
      >
        <div className="filter-search">
          <label className="visually-hidden" htmlFor="browse-q">
            Search submissions
          </label>
          <TextInput id="browse-q" name="q" defaultValue={q} placeholder="Search title or artist" />
        </div>
        <Select aria-label="Genre" value={genre} onChange={(event) => update('genre', event.target.value)}>
          <option value="">All genres</option>
          {meta.genres.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Language"
          value={language}
          onChange={(event) => update('language', event.target.value)}
        >
          <option value="">All languages</option>
          {meta.languages.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Category"
          value={category}
          onChange={(event) => update('category', event.target.value)}
        >
          <option value="">All categories</option>
          {meta.categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" value={sort} onChange={(event) => update('sort', event.target.value)}>
          <option value="newest">Newest first</option>
          <option value="trending">Most interest</option>
          <option value="oldest">Oldest first</option>
        </Select>
        <button type="submit" className="btn btn-primary">
          <SearchIcon /> Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading submissions" />
      ) : data.items.length ? (
        <>
          <p className="mono-label mb-4">{plural(data.pagination.total, 'submission')} in the feed</p>
          <div className="stack">
            {data.items.map((submission) => (
              <article className="submission-card" key={submission.id}>
                <SongCover src={submission.song?.coverUrl} title={submission.title} />
                <div className="flex-1" style={{ minWidth: 0 }}>
                  <Link to={`/label/submissions/${submission.id}`} className="submission-title">
                    {submission.title}
                  </Link>
                  <div className="submission-meta">
                    <span>{submission.artistStageName}</span>
                    <span className="dot-sep">{submission.genre}</span>
                    <span className="dot-sep">{submission.language}</span>
                    <span className="dot-sep">{submission.category}</span>
                    <span className="dot-sep">{formatDate(submission.submittedAt, { short: true })}</span>
                  </div>
                  <div className="row row-tight mt-2">
                    {submission.myReview ? (
                      <Badge tone="accent">your review: {submission.myReview.state}</Badge>
                    ) : (
                      <span className="pill-count">not opened</span>
                    )}
                    <span className="pill-count">{submission.stats.listens} listens</span>
                    <span className="pill-count">{submission.stats.interests} interested</span>
                  </div>
                </div>
                <div className="row row-tight">
                  <StatusBadge status={submission.status} />
                  <Link to={`/label/submissions/${submission.id}`} className="btn btn-sm btn-secondary">
                    Open
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={(next) => update('page', String(next))} />
        </>
      ) : (
        <EmptyState
          title="Nothing matches those filters"
          description="Try widening the genre or language, or clear the search. New submissions arrive as artists publish them."
          action={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
            >
              Clear filters
            </button>
          }
        />
      )}
    </div>
  );
}
