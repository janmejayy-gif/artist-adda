import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { AudioPlayer } from '../components/AudioPlayer.jsx';
import { ProposalForm } from '../components/ProposalForm.jsx';
import { StatusTimeline } from '../components/Timeline.jsx';
import {
  Avatar,
  Badge,
  ErrorState,
  Field,
  Loading,
  Modal,
  Select,
  StatusBadge,
  TextArea,
} from '../components/ui.jsx';
import { LockIcon, ShieldIcon } from '../components/Icons.jsx';
import { DEAL_LABELS, PROPOSAL_META, formatDate, plural } from '../lib/format.js';

const STATUS_OPTIONS = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'LABEL_INTERESTED', 'NEGOTIATION', 'CLOSED'];

export default function SubmissionDetail() {
  const { id } = useParams();
  const auth = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState('demo');
  const [busy, setBusy] = useState(false);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [interestOpen, setInterestOpen] = useState(false);
  const [interestMessage, setInterestMessage] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('copyright');
  const [reportDetails, setReportDetails] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await api.get(`/submissions/${id}`);
      setData(response);
      if (response.permissions?.isOwner) {
        const proposalResponse = await api.get('/proposals').catch(() => ({ items: [] }));
        setProposals(proposalResponse.items.filter((item) => item.submissionId === id));
      }
      const song = response.submission?.song;
      if (!song?.audio?.demo?.available && song?.audio?.final?.available) setVersion('final');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (state) => {
    setBusy(true);
    try {
      await api.post(`/submissions/${id}/review`, { state, note: reviewNote || undefined });
      toast.success(
        state === 'shortlisted' ? 'Shortlisted' : state === 'rejected' ? 'Marked as passed' : 'Interest recorded',
        'The artist can see this decision.',
      );
      setReviewNote('');
      await load();
    } catch (requestError) {
      toast.error('Could not record decision', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const expressInterest = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await api.post(`/submissions/${id}/interest`, { message: interestMessage });
      toast.success('Interest sent', 'A conversation has been opened with the artist.');
      setInterestOpen(false);
      setInterestMessage('');
      await load();
      if (response.conversationId) window.location.assign(`/messages/${response.conversationId}`);
    } catch (requestError) {
      toast.error('Could not send interest', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    try {
      await api.post(`/submissions/${id}/withdraw`);
      toast.success('Submission withdrawn', 'It is closed and no longer visible to labels.');
      setWithdrawOpen(false);
      await load();
    } catch (requestError) {
      toast.error('Could not withdraw', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const overrideStatus = async (status) => {
    setBusy(true);
    try {
      await api.patch(`/submissions/${id}/status`, { status });
      toast.success('Status updated', `Submission moved to ${status}.`);
      await load();
    } catch (requestError) {
      toast.error('Transition refused', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const moderate = async (action) => {
    setBusy(true);
    try {
      await api.post(`/admin/submissions/${id}/moderate`, {
        action,
        note: action === 'reject' ? 'Removed by the platform team.' : 'Approved by the platform team.',
      });
      toast.success(action === 'approve' ? 'Submission approved' : 'Submission removed');
      await load();
    } catch (requestError) {
      toast.error('Moderation failed', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const submitReport = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/reports', {
        targetType: 'submission',
        targetId: id,
        reason: reportReason,
        details: reportDetails,
      });
      toast.success('Report submitted', 'The moderation team will review it.');
      setReportOpen(false);
      setReportDetails('');
    } catch (requestError) {
      toast.error('Could not submit report', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const song = data?.submission?.song;
  const audioOptions = useMemo(() => {
    if (!song) return [];
    return [
      song.audio?.demo?.available ? 'demo' : null,
      song.audio?.final?.available ? 'final' : null,
    ].filter(Boolean);
  }, [song]);

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={4} label="Loading submission" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} />
        <Link to="/" className="btn btn-secondary mt-4">
          Back
        </Link>
      </div>
    );
  }

  const { submission, reviews = [], permissions = {}, labelProfile } = data;
  const isLabel = auth.isLabel;
  const myReview = submission.myReview;

  return (
    <div className="container">
      <div className="page-head">
        <div style={{ minWidth: 0 }}>
          <span className="eyebrow">
            {permissions.isAdmin ? 'Admin view' : isLabel ? 'Review' : 'Your submission'}
          </span>
          <h1 style={{ marginBottom: 'var(--space-2)' }}>{submission.title}</h1>
          <div className="row" style={{ gap: 'var(--space-2)' }}>
            <StatusBadge status={submission.status} />
            <span className="tag">{submission.genre}</span>
            <span className="tag">{submission.language}</span>
            <span className="tag">{submission.category}</span>
            <span className="tag">{submission.visibility.replace('_', ' ')}</span>
          </div>
          <p className="mt-4" style={{ marginBottom: 0 }}>
            {submission.artistStageName || 'Artist'} · submitted {formatDate(submission.submittedAt, { withTime: true })}
            {submission.lastActivityAt ? ` · last activity ${formatDate(submission.lastActivityAt, { withTime: true })}` : ''}
          </p>
        </div>
        <div className="page-head-actions">
          {permissions.isOwner ? (
            <>
              <Link to={`/artist/songs/${submission.songId}`} className="btn btn-secondary">
                Edit song
              </Link>
              {permissions.canWithdraw ? (
                <button type="button" className="btn btn-danger" onClick={() => setWithdrawOpen(true)}>
                  Withdraw
                </button>
              ) : null}
            </>
          ) : null}
          {isLabel && permissions.canReview ? (
            <button type="button" className="btn btn-primary" onClick={() => setProposalOpen(true)}>
              Propose terms
            </button>
          ) : null}
        </div>
      </div>

      <div className="metric-grid">
        <div className="metric">
          <span className="metric-label">Label views</span>
          <span className="metric-value">{submission.stats.views}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Listens</span>
          <span className="metric-value">{submission.stats.listens}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Interested</span>
          <span className="metric-value">{submission.stats.interests}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Shortlists</span>
          <span className="metric-value">{submission.stats.shortlists}</span>
        </div>
      </div>

      {isLabel && !permissions.canListen ? (
        <div className="alert alert-warning">
          <ShieldIcon />
          <span>
            Your label is not verified yet, so audio is locked. Complete your label profile and upload a
            verification document — the platform team reviews every application.
          </span>
        </div>
      ) : null}

      <div className="split">
        <div className="stack-lg">
          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Listen
              </h2>
              {audioOptions.length > 1 ? (
                <div className="row row-tight">
                  {audioOptions.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="tag"
                      aria-pressed={version === option}
                      onClick={() => setVersion(option)}
                    >
                      {option === 'final' ? 'Final master' : 'Demo'}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="panel-body">
              {!audioOptions.length ? (
                <div className="alert mb-0">
                  <span>No audio has been uploaded for this song.</span>
                </div>
              ) : permissions.canListen ? (
                <AudioPlayer songId={song.id} kind={version} title={submission.title} />
              ) : (
                <div className="player-locked">
                  <LockIcon />
                  <span>
                    Audio is available to the owning artist, the platform team, and verified labels only.
                  </span>
                </div>
              )}
            </div>
          </section>

          {submission.pitch ? (
            <section className="panel">
              <div className="panel-header">
                <h2 className="mono-label" style={{ margin: 0 }}>
                  Artist&apos;s pitch
                </h2>
              </div>
              <div className="panel-body">
                <p className="text-sm" style={{ margin: 0, lineHeight: 1.75, color: 'var(--text-muted)' }}>
                  {submission.pitch}
                </p>
              </div>
            </section>
          ) : null}

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Song file
              </h2>
              {song?.durationSec ? (
                <span className="field-hint">
                  {Math.floor(song.durationSec / 60)}:{String(Math.round(song.durationSec % 60)).padStart(2, '0')}
                </span>
              ) : null}
            </div>
            <div className="panel-body">
              <dl className="detail-list">
                <dt>Composer</dt>
                <dd>{song?.credits?.composer || '—'}</dd>
                <dt>Lyricist</dt>
                <dd>{song?.credits?.lyricist || '—'}</dd>
                <dt>Producer</dt>
                <dd>{song?.credits?.producer || '—'}</dd>
                <dt>Mix</dt>
                <dd>{song?.credits?.mixingEngineer || '—'}</dd>
                <dt>Master</dt>
                <dd>{song?.credits?.masteringEngineer || '—'}</dd>
              </dl>

              {song?.collaborators?.length ? (
                <div className="mt-6">
                  <span className="mono-label">Collaborators</span>
                  <div className="chip-row mt-2">
                    {song.collaborators.map((collaborator) => (
                      <span className="tag" key={collaborator.id}>
                        {collaborator.name} · {collaborator.role} · {collaborator.splitPercent}%
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {song?.lyricsText ? (
                <details className="mt-6">
                  <summary className="text-sm" style={{ cursor: 'pointer', color: 'var(--accent)' }}>
                    Lyrics ({song.lyricsText.split(/\s+/).filter(Boolean).length} words)
                  </summary>
                  <pre
                    style={{
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'var(--font-body)',
                      fontSize: 'var(--text-sm)',
                      color: 'var(--text-muted)',
                      marginTop: 'var(--space-3)',
                      lineHeight: 1.8,
                    }}
                  >
                    {song.lyricsText}
                  </pre>
                </details>
              ) : null}
            </div>
          </section>

          {song?.copyright ? (
            <section className="panel">
              <div className="panel-header">
                <h2 className="mono-label" style={{ margin: 0 }}>
                  Rights declaration
                </h2>
                {song.copyright.complete ? (
                  <Badge tone="success">signed</Badge>
                ) : (
                  <Badge tone="warning">incomplete</Badge>
                )}
              </div>
              <div className="panel-body">
                <dl className="detail-list">
                  <dt>Original work</dt>
                  <dd>{song.copyright.isOriginal ? 'Declared original' : 'Not declared'}</dd>
                  <dt>Rights held</dt>
                  <dd>{song.copyright.ownsRights ? 'Artist controls the rights' : 'Not declared'}</dd>
                  <dt>Samples</dt>
                  <dd>
                    {song.copyright.containsSamples
                      ? song.copyright.sampleDetails || 'Declared — details pending'
                      : 'None declared'}
                  </dd>
                  <dt>Signed</dt>
                  <dd>
                    {song.copyright.declarationAcceptedAt
                      ? `${formatDate(song.copyright.declarationAcceptedAt, { withTime: true })} · v${song.copyright.declarationVersion}`
                      : '—'}
                  </dd>
                </dl>
                <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                  {song.copyright.declarationText}
                </p>
              </div>
            </section>
          ) : null}

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Status history
              </h2>
              <span className="field-hint">{plural(submission.statusHistory.length, 'event')}</span>
            </div>
            <div className="panel-body">
              <StatusTimeline events={submission.statusHistory} />
            </div>
          </section>
        </div>

        <aside className="stack">
          {isLabel ? (
            <div className="panel">
              <div className="panel-header">
                <h3 className="mono-label" style={{ margin: 0 }}>
                  Your decision
                </h3>
                {myReview ? <Badge tone="neutral">{myReview.state}</Badge> : null}
              </div>
              <div className="panel-body">
                {!permissions.canReview ? (
                  <p className="field-hint" style={{ marginBottom: 0 }}>
                    Decisions unlock once your label is verified.
                  </p>
                ) : (
                  <>
                    <Field label="Private note (never shown to the artist)" htmlFor="review-note">
                      <TextArea
                        id="review-note"
                        value={reviewNote}
                        onChange={(event) => setReviewNote(event.target.value)}
                        placeholder="What works, what needs a mix pass, why you passed…"
                        maxLength={1500}
                      />
                    </Field>
                    <div className="stack-sm">
                      <button
                        type="button"
                        className="btn btn-secondary btn-block"
                        onClick={() => review('shortlisted')}
                        disabled={busy}
                      >
                        Shortlist this song
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-block"
                        onClick={() => setInterestOpen(true)}
                        disabled={busy}
                      >
                        Express interest
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-block"
                        onClick={() => review('rejected')}
                        disabled={busy}
                      >
                        Pass on it
                      </button>
                    </div>
                    {myReview?.note ? (
                      <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                        Saved note: “{myReview.note}”
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          ) : null}

          {permissions.isOwner ? (
            <>
              <div className="panel">
                <div className="panel-header">
                  <h3 className="mono-label" style={{ margin: 0 }}>
                    Label interest
                  </h3>
                  <span className="pill-count">{reviews.length}</span>
                </div>
                <div className="panel-body">
                  {reviews.length ? (
                    <ul className="stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {reviews.map((reviewItem) => (
                        <li key={reviewItem.id} className="row-between">
                          <span className="text-sm">{reviewItem.labelName || 'A label'}</span>
                          <Badge tone={reviewItem.state === 'interested' ? 'accent' : 'success'}>
                            {reviewItem.state}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="field-hint" style={{ marginBottom: 0 }}>
                      No label has engaged yet. Views are recorded as soon as a verified label opens this
                      submission.
                    </p>
                  )}
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3 className="mono-label" style={{ margin: 0 }}>
                    Proposals
                  </h3>
                  <Link to="/proposals" className="text-sm">
                    All
                  </Link>
                </div>
                <div className="panel-body stack-sm">
                  {proposals.length ? (
                    proposals.map((proposal) => {
                      const meta = PROPOSAL_META[proposal.status] || { label: proposal.status, tone: 'neutral' };
                      return (
                        <Link
                          key={proposal.id}
                          to={`/proposals/${proposal.id}`}
                          className="row-between"
                          style={{ color: 'var(--text)', fontSize: 'var(--text-sm)' }}
                        >
                          <span>
                            {proposal.labelName} · {DEAL_LABELS[proposal.terms.dealType] || proposal.terms.dealType}
                          </span>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </Link>
                      );
                    })
                  ) : (
                    <p className="field-hint" style={{ marginBottom: 0 }}>
                      No proposals yet. Interest usually comes first, then terms.
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : null}

          {!permissions.isOwner && submission.artist ? (
            <div className="panel">
              <div className="panel-header">
                <h3 className="mono-label" style={{ margin: 0 }}>
                  Artist
                </h3>
              </div>
              <div className="panel-body">
                <div className="row" style={{ gap: 'var(--space-3)' }}>
                  <Avatar name={submission.artist.stageName} src={submission.artist.avatarUrl} />
                  <div style={{ minWidth: 0 }}>
                    <Link to={`/artists/${submission.artist.id}`} style={{ color: 'var(--text)' }}>
                      <strong>{submission.artist.stageName}</strong>
                    </Link>
                    <div className="field-hint">
                      {[submission.artist.city, submission.artist.languages?.join(', ')].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </div>
                {submission.artist.bio ? (
                  <p className="text-sm text-muted mt-4" style={{ marginBottom: 0 }}>
                    {submission.artist.bio.slice(0, 240)}
                    {submission.artist.bio.length > 240 ? '…' : ''}
                  </p>
                ) : null}
                {submission.artist.portfolio?.length ? (
                  <div className="chip-row mt-4">
                    {submission.artist.portfolio.slice(0, 3).map((item) => (
                      <a key={item.id} className="tag" href={item.url} target="_blank" rel="noreferrer noopener">
                        {item.title}
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {permissions.isAdmin ? (
            <div className="panel">
              <div className="panel-header">
                <h3 className="mono-label" style={{ margin: 0 }}>
                  Platform controls
                </h3>
              </div>
              <div className="panel-body">
                <Field label="Force status" htmlFor="status">
                  <Select
                    id="status"
                    value={submission.status}
                    onChange={(event) => overrideStatus(event.target.value)}
                    disabled={busy}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </Select>
                </Field>
                <p className="field-hint">Only transitions the state machine allows will succeed.</p>
                <div className="stack-sm mt-4">
                  <button type="button" className="btn btn-secondary btn-block" onClick={() => moderate('approve')} disabled={busy}>
                    Approve for the label feed
                  </button>
                  <button type="button" className="btn btn-danger btn-block" onClick={() => moderate('reject')} disabled={busy}>
                    Remove and reject
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="panel">
            <div className="panel-body">
              <h3 style={{ fontSize: 'var(--text-base)' }}>Something wrong?</h3>
              <p className="field-hint">
                Report a rights or conduct issue. Reports go only to the platform team.
              </p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportOpen(true)}>
                Report this submission
              </button>
            </div>
          </div>
        </aside>
      </div>

      <ProposalForm
        open={proposalOpen}
        onClose={() => setProposalOpen(false)}
        submissionId={id}
        songTitle={submission.title}
        onCreated={load}
      />

      <Modal
        open={interestOpen}
        onClose={() => setInterestOpen(false)}
        title={`Express interest — ${submission.title}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setInterestOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="interest-form" className="btn btn-primary" disabled={busy}>
              Send interest
            </button>
          </>
        }
      >
        <form id="interest-form" onSubmit={expressInterest}>
          <p className="text-sm text-muted">
            This moves the submission to <strong>Label interested</strong>, opens a conversation with the
            artist and notifies them by email.
          </p>
          <Field label="Message to the artist" htmlFor="interest-message" optional>
            <TextArea
              id="interest-message"
              value={interestMessage}
              onChange={(event) => setInterestMessage(event.target.value)}
              placeholder="We would like to license this for…"
            />
          </Field>
        </form>
      </Modal>

      <Modal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Withdraw this submission?"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setWithdrawOpen(false)}>
              Keep it open
            </button>
            <button type="button" className="btn btn-danger" onClick={withdraw} disabled={busy}>
              Withdraw submission
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">
          The submission moves to <strong>CLOSED</strong> and disappears from the label feed. Your song and
          its files stay in your catalogue, and you can submit it again later.
        </p>
      </Modal>

      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report a submission"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setReportOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="report-form" className="btn btn-primary" disabled={busy}>
              Submit report
            </button>
          </>
        }
      >
        <form id="report-form" onSubmit={submitReport}>
          <Field label="Reason" htmlFor="report-reason">
            <Select id="report-reason" value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
              <option value="copyright">Copyright or rights issue</option>
              <option value="impersonation">Impersonation</option>
              <option value="harassment">Harassment</option>
              <option value="spam">Spam or duplicate</option>
              <option value="explicit_content">Explicit content</option>
              <option value="fraud">Fraud</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <Field label="Details" htmlFor="report-details" optional>
            <TextArea
              id="report-details"
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              maxLength={2000}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
