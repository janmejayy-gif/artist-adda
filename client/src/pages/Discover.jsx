import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  EmptyState,
  ErrorState,
  Loading,
  Pagination,
  Select,
  SongCover,
  TextInput,
} from '../components/ui.jsx';
import { ArrowRightIcon, LockIcon, SearchIcon } from '../components/Icons.jsx';
import { formatDate, plural } from '../lib/format.js';

export default function Discover() {
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const filters = useMemo(
    () => ({
      q: searchParams.get('q') || '',
      genre: searchParams.get('genre') || '',
      language: searchParams.get('language') || '',
      sort: searchParams.get('sort') || 'newest',
      page: searchParams.get('page') || '1',
    }),
    [searchParams],
  );

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    params.set('limit', '12');
    return params.toString();
  }, [filters]);

  useEffect(() => {
    api.get('/discover/meta').then(setMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/discover/songs?${queryString}`);
      setData(response);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    load();
  }, [load]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const onSearchSubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    updateFilter('q', String(form.get('q') || '').trim());
  };

  const hasResults = !loading && !error && data.items.length > 0;
  const showEmptyState = !loading && !error && data.items.length === 0;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Discovery</span>
          <h1>The public catalogue</h1>
          <p>
            Original songs that artists chose to list openly. Audio is streamed only to verified labels;
            this catalogue is for discovery, credits and context.
          </p>
        </div>
        {auth.isLabel ? (
          <div className="page-head-actions">
            <Link to="/label/browse" className="btn btn-primary">
              Label review feed <ArrowRightIcon />
            </Link>
          </div>
        ) : null}
      </div>

      <form className="filter-bar" onSubmit={onSearchSubmit}>
        <div className="filter-search">
          <label className="visually-hidden" htmlFor="discover-q">
            Search songs
          </label>
          <TextInput
            id="discover-q"
            name="q"
            defaultValue={filters.q}
            placeholder="Search by song or artist"
          />
        </div>
        <Select
          aria-label="Genre"
          value={filters.genre}
          onChange={(event) => updateFilter('genre', event.target.value)}
        >
          <option value="">All genres</option>
          {(meta?.genres || []).map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Language"
          value={filters.language}
          onChange={(event) => updateFilter('language', event.target.value)}
        >
          <option value="">All languages</option>
          {(meta?.languages || []).map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort"
          value={filters.sort}
          onChange={(event) => updateFilter('sort', event.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="trending">Most label interest</option>
        </Select>
        <button type="submit" className="btn btn-primary">
          <SearchIcon /> Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading the catalogue" />
      ) : hasResults ? (
        <>
          <p className="mono-label mb-4">{plural(data.pagination.total, 'public submission')}</p>
          <div className="grid grid-auto">
            {data.items.map((item) => (
              <article className="artist-card" key={item.id}>
                <div className="row" style={{ gap: 'var(--space-3)' }}>
                  <SongCover src={item.coverUrl} title={item.title} />
                  <div className="flex-1" style={{ minWidth: 0 }}>
                    <h3 className="artist-name truncate" title={item.title}>
                      {item.title}
                    </h3>
                    <span className="artist-sub">{item.artist?.stageName || 'Independent artist'}</span>
                  </div>
                </div>
                {item.pitch ? <p className="artist-bio">{item.pitch}</p> : null}
                <div className="chip-row">
                  <span className="tag">{item.genre}</span>
                  <span className="tag">{item.language}</span>
                  <span className="tag">{item.category}</span>
                </div>
                <div className="artist-card-foot">
                  <span>{formatDate(item.submittedAt, { short: true })}</span>
                  <span>
                    {item.signals.labelsInterested
                      ? `${item.signals.labelsInterested} interested`
                      : 'No label signal yet'}
                  </span>
                </div>
                <div className="row row-tight">
                  {item.artist?.id ? (
                    <Link to={`/artists/${item.artist.id}`} className="btn btn-sm btn-secondary">
                      Artist
                    </Link>
                  ) : null}
                  <span className="player-locked" style={{ padding: '0.25rem 0.5rem', border: 'none' }}>
                    <LockIcon size={13} /> Audio for verified labels
                  </span>
                </div>
              </article>
            ))}
          </div>
          <Pagination
            pagination={data.pagination}
            onPage={(page) => updateFilter('page', String(page))}
          />
        </>
      ) : showEmptyState ? (
        <EmptyState
          title="Nothing matches those filters"
          description="Try a different genre or language, or clear the search. Artists can also keep a submission visible to verified labels only."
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
      ) : null}
    </div>
  );
}
