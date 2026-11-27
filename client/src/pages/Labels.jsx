import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { LabelCard } from '../components/cards.jsx';
import {
  EmptyState,
  ErrorState,
  Loading,
  Pagination,
  Select,
  TextInput,
} from '../components/ui.jsx';
import { SearchIcon } from '../components/Icons.jsx';

export default function Labels() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const q = searchParams.get('q') || '';
  const genre = searchParams.get('genre') || '';
  const labelType = searchParams.get('labelType') || '';
  const page = searchParams.get('page') || '1';

  useEffect(() => {
    api.get('/discover/meta').then(setMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page, limit: '12', verifiedOnly: 'true' });
      if (q) params.set('q', q);
      if (genre) params.set('genre', genre);
      if (labelType) params.set('labelType', labelType);
      setData(await api.get(`/labels?${params.toString()}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [q, genre, labelType, page]);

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
          <span className="eyebrow">Labels</span>
          <h1>The demand side, verified</h1>
          <p>
            Every label in this directory has had its paperwork checked by the platform team before it
            could listen to a single submission.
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
          <label className="visually-hidden" htmlFor="label-q">
            Search labels
          </label>
          <TextInput id="label-q" name="q" defaultValue={q} placeholder="Search labels" />
        </div>
        <Select aria-label="Genre" value={genre} onChange={(event) => update('genre', event.target.value)}>
          <option value="">All genres</option>
          {(meta?.genres || []).map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Label type"
          value={labelType}
          onChange={(event) => update('labelType', event.target.value)}
        >
          <option value="">All label types</option>
          <option value="independent">Independent</option>
          <option value="major">Major</option>
          <option value="sublabel">Sub-label</option>
          <option value="distributor">Distributor</option>
          <option value="publisher">Publisher</option>
        </Select>
        <button type="submit" className="btn btn-primary">
          <SearchIcon /> Search
        </button>
      </form>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={3} label="Loading labels" />
      ) : data.items.length ? (
        <>
          <div className="grid grid-auto">
            {data.items.map((label) => (
              <LabelCard key={label.id} label={label} />
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={(next) => update('page', String(next))} />
        </>
      ) : (
        <EmptyState
          title="No verified labels to show yet"
          description="Label verification is manual, so this directory starts empty. Applications in review will appear here once approved."
        />
      )}
    </div>
  );
}
