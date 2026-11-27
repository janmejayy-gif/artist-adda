import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge, EmptyState, ErrorState, Loading } from '../components/ui.jsx';
import { AGREEMENT_META, DEAL_LABELS, formatDate, formatMoney } from '../lib/format.js';

export default function Agreements() {
  const auth = useAuth();
  const [data, setData] = useState({ items: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .get('/agreements')
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Agreements</span>
          <h1>Signed records</h1>
          <p>
            Each agreement is a snapshot of the terms both parties accepted, with consent timestamps and an
            audit trail. Copyright stays with the artist.
          </p>
        </div>
      </div>

      {error ? <ErrorState error={error} /> : null}

      {loading ? (
        <Loading rows={3} label="Loading agreements" />
      ) : data.items.length ? (
        <div className="stack">
          {data.items.map((agreement) => {
            const meta = AGREEMENT_META[agreement.status] || {
              label: agreement.status,
              tone: 'neutral',
            };
            return (
              <article className="panel" key={agreement.id}>
                <div className="panel-body">
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 'var(--space-2)' }}>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <Badge tone="neutral">
                          {DEAL_LABELS[agreement.dealType] || agreement.dealType}
                        </Badge>
                        <span className="field-hint">{formatDate(agreement.createdAt)}</span>
                      </div>
                      <h3 style={{ margin: '0.5rem 0 0', fontSize: 'var(--text-lg)' }}>
                        {agreement.songTitle}
                      </h3>
                      <div className="field-hint">
                        {auth.isArtist ? `With ${agreement.labelName}` : `With ${agreement.songTitle ? 'the artist' : 'artist'}`}
                      </div>
                      <div className="row row-tight mt-4">
                        <span className="pill-count">{agreement.terms.royaltyPercent}% royalty</span>
                        <span className="pill-count">
                          {formatMoney(agreement.terms.advanceAmount, agreement.terms.currency)} advance
                        </span>
                        <span className="pill-count">{agreement.terms.termMonths} months</span>
                      </div>
                    </div>
                    <Link to={`/agreements/${agreement.id}`} className="btn btn-sm btn-secondary">
                      Open
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No agreements yet"
          description="An agreement is created when an artist accepts a proposal. It stays pending until the artist signs it."
          action={<Link to="/proposals" className="btn btn-secondary">View proposals</Link>}
        />
      )}
    </div>
  );
}
