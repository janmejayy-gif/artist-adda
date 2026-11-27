import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  Badge,
  ErrorState,
  Field,
  Loading,
  Modal,
  TextArea,
} from '../components/ui.jsx';
import { CheckIcon, ShieldIcon } from '../components/Icons.jsx';
import { AGREEMENT_META, DEAL_LABELS, formatDate, formatMoney } from '../lib/format.js';

export default function AgreementDetail() {
  const { id } = useParams();
  const auth = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [terminateReason, setTerminateReason] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api.get(`/agreements/${id}`));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const sign = async () => {
    setBusy(true);
    try {
      await api.post(`/agreements/${id}/consent`, { accept: true });
      toast.success('Agreement signed', 'It is active and the submission is now closed.');
      setSignOpen(false);
      setAgreed(false);
      await load();
    } catch (requestError) {
      toast.error('Could not sign', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const terminate = async () => {
    setBusy(true);
    try {
      await api.post(`/agreements/${id}/terminate`, { reason: terminateReason });
      toast.success('Agreement terminated');
      setTerminateOpen(false);
      await load();
    } catch (requestError) {
      toast.error('Could not terminate', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={3} label="Loading agreement" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} />
        <Link to="/agreements" className="btn btn-secondary mt-4">
          Back to agreements
        </Link>
      </div>
    );
  }

  const { agreement, permissions, signatureText } = data;
  const meta = AGREEMENT_META[agreement.status] || { label: agreement.status, tone: 'neutral' };

  return (
    <div className="container" style={{ maxWidth: 980 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Agreement record</span>
          <h1>{agreement.songTitle}</h1>
          <div className="row" style={{ gap: 'var(--space-2)' }}>
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <Badge tone="neutral">{DEAL_LABELS[agreement.dealType] || agreement.dealType}</Badge>
            <span className="field-hint">
              {agreement.labelName} · created {formatDate(agreement.createdAt)}
            </span>
          </div>
        </div>
        <div className="page-head-actions">
          <Link to={`/submissions/${agreement.submissionId}`} className="btn btn-secondary">
            Submission
          </Link>
          {permissions.canSign ? (
            <button type="button" className="btn btn-primary" onClick={() => setSignOpen(true)}>
              Sign agreement
            </button>
          ) : null}
          {permissions.canTerminate ? (
            <button type="button" className="btn btn-danger" onClick={() => setTerminateOpen(true)}>
              Terminate
            </button>
          ) : null}
        </div>
      </div>

      <div className="alert">
        <ShieldIcon />
        <div>
          <strong>{agreement.ownership.statement}</strong>
          <p className="text-sm" style={{ margin: '0.25rem 0 0' }}>
            Recorded ownership: retained by the artist. Copyright transfer:{' '}
            {agreement.ownership.copyrightTransfer ? 'yes' : 'no'}.
          </p>
        </div>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Terms
              </h2>
            </div>
            <div className="panel-body">
              <dl className="detail-list">
                <dt>Deal type</dt>
                <dd>{DEAL_LABELS[agreement.dealType] || agreement.dealType}</dd>
                <dt>Royalty</dt>
                <dd>{agreement.terms.royaltyPercent}%</dd>
                <dt>Advance</dt>
                <dd>{formatMoney(agreement.terms.advanceAmount, agreement.terms.currency)}</dd>
                <dt>Term</dt>
                <dd>{agreement.terms.termMonths} months</dd>
                <dt>Territory</dt>
                <dd>{agreement.terms.territory}</dd>
                <dt>Exclusivity</dt>
                <dd>{agreement.terms.exclusivity ? 'Exclusive' : 'Non-exclusive'}</dd>
                <dt>Effective</dt>
                <dd>{agreement.effectiveAt ? formatDate(agreement.effectiveAt) : 'On signature'}</dd>
                <dt>Expires</dt>
                <dd>{agreement.expiresAt ? formatDate(agreement.expiresAt) : '—'}</dd>
                <dt>Notes</dt>
                <dd>{agreement.terms.notes || '—'}</dd>
              </dl>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Signatures
              </h2>
            </div>
            <div className="panel-body">
              <div className="grid grid-2">
                <div>
                  <span className="mono-label">Label</span>
                  <p className="text-sm mt-2" style={{ marginBottom: '0.25rem' }}>
                    {agreement.consents.label?.name || agreement.labelName}
                  </p>
                  <p className="field-hint">
                    {agreement.consents.label?.at
                      ? formatDate(agreement.consents.label.at, { withTime: true })
                      : 'Not recorded'}
                  </p>
                </div>
                <div>
                  <span className="mono-label">Artist</span>
                  <p className="text-sm mt-2" style={{ marginBottom: '0.25rem' }}>
                    {agreement.consents.artist?.name ||
                      (agreement.status === 'pending_artist_consent' ? 'Awaiting signature' : '—')}
                  </p>
                  <p className="field-hint">
                    {agreement.consents.artist?.at
                      ? formatDate(agreement.consents.artist.at, { withTime: true })
                      : 'Not signed yet'}
                  </p>
                </div>
              </div>
              {agreement.consents.artist?.statement ? (
                <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                  {agreement.consents.artist.statement}
                </p>
              ) : null}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Audit trail
              </h2>
            </div>
            <div className="panel-body">
              <ol className="timeline">
                {[...agreement.audit].reverse().map((entry, index) => (
                  <li className={`timeline-item ${index === 0 ? 'is-current' : ''}`} key={entry.id}>
                    <p className="timeline-title">{entry.action.replace('agreement.', '').replaceAll('_', ' ')}</p>
                    <p className="timeline-meta">
                      {formatDate(entry.at, { withTime: true })} · {entry.byRole || 'system'}
                    </p>
                    {entry.note ? <p className="timeline-note">{entry.note}</p> : null}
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
                Status
              </h3>
              <Badge tone={meta.tone}>{meta.label}</Badge>
            </div>
            <div className="panel-body">
              {agreement.status === 'pending_artist_consent' ? (
                <p className="field-hint" style={{ marginBottom: 0 }}>
                  The artist has accepted the terms. The agreement activates only when they sign it in their
                  own account.
                </p>
              ) : agreement.status === 'active' ? (
                <p className="field-hint" style={{ marginBottom: 0 }}>
                  Both parties are bound by the terms above for the stated term and territory.
                </p>
              ) : (
                <p className="field-hint" style={{ marginBottom: 0 }}>
                  {agreement.status === 'terminated'
                    ? 'Ended by a party. The audit trail above is preserved.'
                    : 'This agreement is not active.'}
                </p>
              )}
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 'var(--text-lg)' }}>Read before signing</h3>
            <ul className="text-sm" style={{ paddingLeft: '1.1rem', margin: 0, lineHeight: 1.8 }}>
              <li>You retain ownership of the master and composition.</li>
              <li>This platform records rights; it does not register them.</li>
              <li>Signature timestamps and IP are stored as consent evidence.</li>
            </ul>
            {auth.isArtist && agreement.status === 'pending_artist_consent' ? (
              <button
                type="button"
                className="btn btn-primary btn-block mt-4"
                onClick={() => setSignOpen(true)}
              >
                <CheckIcon /> Sign agreement
              </button>
            ) : null}
          </div>
        </aside>
      </div>

      <Modal
        open={signOpen}
        onClose={() => setSignOpen(false)}
        title="Sign this agreement"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSignOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={sign} disabled={busy || !agreed}>
              Sign and activate
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">{signatureText}</p>
        <dl className="detail-list">
          <dt>Royalty</dt>
          <dd>{agreement.terms.royaltyPercent}%</dd>
          <dt>Term</dt>
          <dd>{agreement.terms.termMonths} months</dd>
          <dt>Territory</dt>
          <dd>{agreement.terms.territory}</dd>
        </dl>
        <label className="checkbox-row mt-4">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          <span>
            I have read the terms, I consent to this licence, and I understand that my copyright is not
            transferred.
          </span>
        </label>
      </Modal>

      <Modal
        open={terminateOpen}
        onClose={() => setTerminateOpen(false)}
        title="Terminate this agreement?"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTerminateOpen(false)}>
              Keep it active
            </button>
            <button type="button" className="btn btn-danger" onClick={terminate} disabled={busy}>
              Terminate
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Termination ends the licence immediately. The record and audit trail stay available to both
          parties.
        </p>
        <Field label="Reason" htmlFor="terminate-reason" optional>
          <TextArea
            id="terminate-reason"
            value={terminateReason}
            onChange={(event) => setTerminateReason(event.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}
