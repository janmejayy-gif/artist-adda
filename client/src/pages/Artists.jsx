import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { ArtistCard } from '../components/cards.jsx';
import {
  EmptyState,
  ErrorState,
  Loading,
  Pagination,
  Select,
  TextInput,
} from '../components/ui.jsx';
import { SearchIcon } from '../components/Icons.jsx';

export default function Artists() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const q = searchParams.get('q') || '';
  const genre = searchParams.get('genre') || '';
  const page = searchParams.get('page') || '1';

  useEffect(() => {
    api.get('/discover/meta').then(setMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page, limit: '12' });
      if (q) params.set('q', q);
      if (genre) params.set('genre', genre);
      setData(await api.get(`/artists?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [q, genre, page]);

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
          <span className="eyebrow">Artists</span>
          <h1>Who is on the adda</h1>
          <p>
            Independent artists with declared rights and real catalogue. Signal counts reflect label
            activity, not marketing.
          </p>
        </div>
      </div>

      <form
        className="filter-bar"
        onSubmit={(event) => {
          event.preventDefault();
          update('q', String(new FormData(event.currentTarget).get('q') || '').trim());
        }}
      >
        <div className="filter-search">
          <label className="visually-hidden" htmlFor="artist-q">
            Search artists
          </label>
          <TextInput id="artist-q" name="q" defaultValue={q} placeholder="Search by name, city or skill" />
        </div>
        <Select aria-label="Genre" value={genre} onChange={(event) => update('genre', event.target.value)}>
          <option value="">All genres</option>
          {(meta?.genres || []).map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <button type="submit" className="btn btn-primary">
          <SearchIcon /> Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={3} label="Loading artists" />
      ) : data.items.length ? (
        <>
          <div className="grid grid-auto">
            {data.items.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={(next) => update('page', String(next))} />
        </>
      ) : (
        <EmptyState
          title="No artists match that search"
          description="Try another spelling, or browse without filters. New artists appear here as soon as their profile exists."
        />
      )}
    </div>
  );
}
