import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  Badge,
  ErrorState,
  Field,
  Loading,
  Modal,
  Select,
  TextArea,
  TextInput,
} from '../components/ui.jsx';
import { DEAL_LABELS, PROPOSAL_META, formatDate, formatMoney } from '../lib/format.js';

const DEAL_OPTIONS = [
  ['license', 'Licence'],
  ['distribution', 'Distribution'],
  ['collaboration', 'Collaboration'],
  ['publishing', 'Publishing'],
];

export default function ProposalDetail() {
  const { id } = useParams();
  const auth = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [counterOpen, setCounterOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineNote, setDeclineNote] = useState('');
  const [counter, setCounter] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await api.get(`/proposals/${id}`);
      setData(response);
      setCounter({
        dealType: response.proposal.terms.dealType,
        royaltyPercent: response.proposal.terms.royaltyPercent,
        advanceAmount: response.proposal.terms.advanceAmount,
        currency: response.proposal.terms.currency,
        territory: response.proposal.terms.territory,
        termMonths: response.proposal.terms.termMonths,
        exclusivity: response.proposal.terms.exclusivity,
        notes: response.proposal.terms.notes,
        note: '',
      });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (path, body, successMessage) => {
    setBusy(true);
    try {
      const response = await api.post(`/proposals/${id}/${path}`, body || {});
      toast.success(successMessage);
      if (response.agreementId) {
        navigate(`/agreements/${response.agreementId}`);
        return;
      }
      await load();
    } catch (requestError) {
      toast.error('Action failed', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const sendCounter = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post(`/proposals/${id}/counter`, {
        ...counter,
        royaltyPercent: Number(counter.royaltyPercent),
        advanceAmount: Number(counter.advanceAmount),
        termMonths: Number(counter.termMonths),
      });
      toast.success('Counter-offer sent', 'The other party has been notified.');
      setCounterOpen(false);
      await load();
    } catch (requestError) {
      toast.error('Could not send counter', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={3} label="Loading proposal" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} />
        <Link to="/proposals" className="btn btn-secondary mt-4">
          Back to proposals
        </Link>
      </div>
    );
  }

  const { proposal, permissions } = data;
  const meta = PROPOSAL_META[proposal.status] || { label: proposal.status, tone: 'neutral' };
  const isOpen = ['proposed', 'countered'].includes(proposal.status);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Proposal</span>
          <h1>{proposal.songTitle || 'Deal terms'}</h1>
          <div className="row" style={{ gap: 'var(--space-2)' }}>
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <Badge tone="neutral">{DEAL_LABELS[proposal.terms.dealType] || proposal.terms.dealType}</Badge>
            <span className="field-hint">
              from {proposal.labelName} · created {formatDate(proposal.createdAt)}
            </span>
          </div>
        </div>
        <div className="page-head-actions">
          <Link to={`/submissions/${proposal.submissionId}`} className="btn btn-secondary">
            Open submission
          </Link>
          {proposal.agreementId ? (
            <Link to={`/agreements/${proposal.agreementId}`} className="btn btn-primary">
              View agreement
            </Link>
          ) : null}
        </div>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Current terms
              </h2>
              <span className="field-hint">
                {proposal.versions.length} version{proposal.versions.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="panel-body">
              <dl className="detail-list">
                <dt>Deal type</dt>
                <dd>{DEAL_LABELS[proposal.terms.dealType] || proposal.terms.dealType}</dd>
                <dt>Royalty</dt>
                <dd>{proposal.terms.royaltyPercent}% of net receipts</dd>
                <dt>Advance</dt>
                <dd>{formatMoney(proposal.terms.advanceAmount, proposal.terms.currency)}</dd>
                <dt>Term</dt>
                <dd>{proposal.terms.termMonths} months</dd>
                <dt>Territory</dt>
                <dd>{proposal.terms.territory}</dd>
                <dt>Exclusivity</dt>
                <dd>{proposal.terms.exclusivity ? 'Exclusive' : 'Non-exclusive'}</dd>
                <dt>Notes</dt>
                <dd>{proposal.terms.notes || '—'}</dd>
              </dl>
              <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                This does not transfer copyright. The artist remains the owner of the recording and the
                composition; a signed agreement only records the licence described above.
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Version history
              </h2>
            </div>
            <div className="panel-body">
              <ol className="timeline">
                {[...proposal.versions].reverse().map((version, index) => (
                  <li className={`timeline-item ${index === 0 ? 'is-current' : ''}`} key={version.id}>
                    <p className="timeline-title">
                      {version.byRole === 'artist' ? 'Artist' : 'Label'} version ·{' '}
                      {version.terms.royaltyPercent}% royalty · {version.terms.termMonths} months
                    </p>
                    <p className="timeline-meta">
                      {formatDate(version.at, { withTime: true })} ·{' '}
                      {formatMoney(version.terms.advanceAmount, version.terms.currency)} advance
                    </p>
                    {version.note ? <p className="timeline-note">{version.note}</p> : null}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>

        <aside className="stack">
          <div className="panel">
            <div className="panel-header">
              <h3 className="mono-label" style={{ margin: 0 }}>
                Your move
              </h3>
            </div>
            <div className="panel-body stack-sm">
              {!isOpen ? (
                <p className="field-hint" style={{ marginBottom: 0 }}>
                  This proposal is {proposal.status}. No further action is possible.
                </p>
              ) : (
                <>
                  {permissions.canAccept ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      onClick={() => act('accept', {}, 'Terms accepted — sign the agreement to activate it')}
                      disabled={busy}
                    >
                      Accept terms
                    </button>
                  ) : null}
                  {permissions.canCounter ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-block"
                      onClick={() => setCounterOpen(true)}
                      disabled={busy}
                    >
                      Send counter-offer
                    </button>
                  ) : null}
                  {permissions.canDecline ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-block"
                      onClick={() => setDeclineOpen(true)}
                      disabled={busy}
                    >
                      Decline
                    </button>
                  ) : null}
                  {permissions.canWithdraw ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-block"
                      onClick={() => act('withdraw', {}, 'Proposal withdrawn')}
                      disabled={busy}
                    >
                      Withdraw proposal
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 'var(--text-lg)' }}>
              {auth.isArtist ? 'What accepting means' : 'What happens next'}
            </h3>
            <p className="text-sm text-muted" style={{ marginBottom: 0 }}>
              {auth.isArtist
                ? 'Accepting creates an agreement record with these exact terms. You then sign it explicitly — only then does it become active, and only then does the submission close.'
                : 'The artist can accept, counter or decline. If they accept, an agreement is created and waits for their signature. Nothing is binding before that.'}
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={counterOpen}
        onClose={() => setCounterOpen(false)}
        title="Counter-offer"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCounterOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="counter-form" className="btn btn-primary" disabled={busy}>
              Send counter
            </button>
          </>
        }
      >
        {counter ? (
          <form id="counter-form" onSubmit={sendCounter}>
            <div className="grid grid-2">
              <Field label="Deal type" htmlFor="counter-deal">
                <Select
                  id="counter-deal"
                  value={counter.dealType}
                  onChange={(event) => setCounter({ ...counter, dealType: event.target.value })}
                >
                  {DEAL_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Royalty %" htmlFor="counter-royalty">
                <TextInput
                  id="counter-royalty"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={counter.royaltyPercent}
                  onChange={(event) => setCounter({ ...counter, royaltyPercent: event.target.value })}
                />
              </Field>
              <Field label="Advance" htmlFor="counter-advance">
                <TextInput
                  id="counter-advance"
                  type="number"
                  min="0"
                  step="1000"
                  value={counter.advanceAmount}
                  onChange={(event) => setCounter({ ...counter, advanceAmount: event.target.value })}
                />
              </Field>
              <Field label="Term (months)" htmlFor="counter-term">
                <TextInput
                  id="counter-term"
                  type="number"
                  min="0"
                  max="600"
                  value={counter.termMonths}
                  onChange={(event) => setCounter({ ...counter, termMonths: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Territory" htmlFor="counter-territory">
              <TextInput
                id="counter-territory"
                value={counter.territory}
                onChange={(event) => setCounter({ ...counter, territory: event.target.value })}
              />
            </Field>
            <label className="checkbox-row mb-6">
              <input
                type="checkbox"
                checked={counter.exclusivity}
                onChange={(event) => setCounter({ ...counter, exclusivity: event.target.checked })}
              />
              <span>Exclusive within this territory and term.</span>
            </label>
            <Field label="Note" htmlFor="counter-note" optional>
              <TextArea
                id="counter-note"
                value={counter.note}
                onChange={(event) => setCounter({ ...counter, note: event.target.value })}
              />
            </Field>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        title="Decline this proposal?"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDeclineOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => act('decline', { note: declineNote }, 'Proposal declined')}
              disabled={busy}
            >
              Decline proposal
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">
          The submission returns to <strong>Label interested</strong> so the conversation can continue.
        </p>
        <Field label="Reason (shared with the other party)" htmlFor="decline-note" optional>
          <TextArea
            id="decline-note"
            value={declineNote}
            onChange={(event) => setDeclineNote(event.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}
