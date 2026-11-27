import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge, EmptyState, ErrorState, Loading } from '../components/ui.jsx';
import { DEAL_LABELS, PROPOSAL_META, formatDate, formatMoney } from '../lib/format.js';

export default function Proposals() {
  const auth = useAuth();
  const [data, setData] = useState({ items: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .get('/proposals')
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">{auth.isArtist ? 'Incoming' : 'Outgoing'} proposals</span>
          <h1>Deal terms</h1>
          <p>
            A proposal is a recorded offer, not a contract. Nothing becomes binding until the artist signs an
            agreement.
          </p>
        </div>
      </div>

      {error ? <ErrorState error={error} /> : null}

      {loading ? (
        <Loading rows={3} label="Loading proposals" />
      ) : data.items.length ? (
        <div className="stack">
          {data.items.map((proposal) => {
            const meta = PROPOSAL_META[proposal.status] || { label: proposal.status, tone: 'neutral' };
            return (
              <article className="panel" key={proposal.id}>
                <div className="panel-body">
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 'var(--space-2)' }}>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <Badge tone="neutral">{DEAL_LABELS[proposal.terms.dealType] || proposal.terms.dealType}</Badge>
                        <span className="field-hint">{formatDate(proposal.createdAt)}</span>
                      </div>
                      <h3 style={{ margin: '0.5rem 0 0', fontSize: 'var(--text-lg)' }}>
                        {proposal.songTitle || 'Submission'}
                      </h3>
                      <div className="field-hint">
                        {auth.isArtist ? `From ${proposal.labelName}` : 'Sent by your label'}
                      </div>
                      <div className="row row-tight mt-4">
                        <span className="pill-count">{proposal.terms.royaltyPercent}% royalty</span>
                        <span className="pill-count">
                          {formatMoney(proposal.terms.advanceAmount, proposal.terms.currency)} advance
                        </span>
                        <span className="pill-count">{proposal.terms.termMonths} months</span>
                        <span className="pill-count">{proposal.terms.territory}</span>
                      </div>
                    </div>
                    <Link to={`/proposals/${proposal.id}`} className="btn btn-sm btn-secondary">
                      Review
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No proposals yet"
          description={
            auth.isArtist
              ? 'When a label wants to move from interest to terms, the proposal appears here. You can accept, decline or counter each version.'
              : 'Once you have expressed interest, send a proposal from the submission page. Every version is kept.'
          }
          action={
            auth.isLabel ? (
              <Link to="/label/browse" className="btn btn-primary">
                Browse submissions
              </Link>
            ) : null
          }
        />
      )}
    </div>
  );
}
