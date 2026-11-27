import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '../components/Icons.jsx';

const STAGES = [
  { key: 'DRAFT', note: 'You are still working on the song. Nothing leaves your workspace.' },
  { key: 'SUBMITTED', note: 'The declaration is signed and the track enters the label feed.' },
  { key: 'UNDER_REVIEW', note: 'A verified label opens it. The review clock starts.' },
  { key: 'SHORTLISTED / REJECTED', note: 'A label makes a call. Both outcomes are recorded.' },
  { key: 'LABEL_INTERESTED', note: 'A label raises its hand and opens a conversation.' },
  { key: 'NEGOTIATION', note: 'Terms are proposed and countered, version by version.' },
  { key: 'CLOSED', note: 'Signed, withdrawn, or passed. The file stays in your archive.' },
];

export default function HowItWorks() {
  return (
    <div className="container section">
      <span className="eyebrow">The process</span>
      <h1 style={{ maxWidth: '20ch' }}>How a song travels through Artist Adda</h1>
      <p className="lede">
        Every state is visible, every transition is logged, and nothing about your copyright changes by
        submitting. This is the full path a submission can take.
      </p>

      <div className="split mt-8">
        <div>
          <h2>For artists</h2>
          <ol className="timeline mt-6" style={{ marginLeft: '0.25rem' }}>
            <li className="timeline-item is-current">
              <p className="timeline-title">1. Create your account and artist profile</p>
              <p className="timeline-note">
                Your stage name, genres, languages, socials and portfolio. A complete profile is what a label
                sees alongside your song.
              </p>
            </li>
            <li className="timeline-item">
              <p className="timeline-title">2. Register the song</p>
              <p className="timeline-note">
                Title, genre, language, lyrics, credits, collaborators and — crucially — the originality and
                rights declaration. You can store both a demo and a final master.
              </p>
            </li>
            <li className="timeline-item">
              <p className="timeline-title">3. Choose visibility and submit</p>
              <p className="timeline-note">
                Labels-only keeps it inside the verified feed. Public also lists it in the open catalogue.
                Invitation-only hides it from everyone until you invite a label.
              </p>
            </li>
            <li className="timeline-item">
              <p className="timeline-title">4. Watch the review timeline</p>
              <p className="timeline-note">
                Each label that opens your submission is recorded. Shortlists and passes appear immediately,
                with no private notes shared.
              </p>
            </li>
            <li className="timeline-item">
              <p className="timeline-title">5. Talk terms in the open</p>
              <p className="timeline-note">
                Interest opens a direct conversation. A formal proposal captures royalty, advance, territory,
                term and exclusivity — and you can counter any of it.
              </p>
            </li>
            <li className="timeline-item">
              <p className="timeline-title">6. Sign, or don&apos;t</p>
              <p className="timeline-note">
                Accepting a proposal creates an agreement record. It only becomes active when you sign it,
                and it never transfers your copyright.
              </p>
            </li>
          </ol>
        </div>

        <aside className="stack">
          <div className="panel">
            <div className="panel-header">
              <h4 className="mono-label" style={{ margin: 0 }}>
                Submission statuses
              </h4>
            </div>
            <div className="panel-body">
              <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {STAGES.map((stage) => (
                  <li key={stage.key}>
                    <span className="badge badge-neutral badge-plain">{stage.key}</span>
                    <p className="text-sm text-muted" style={{ margin: '0.25rem 0 0' }}>
                      {stage.note}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="card" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)' }}>
            <h4 style={{ marginBottom: 'var(--space-2)' }}>What we never do</h4>
            <ul className="text-sm" style={{ paddingLeft: '1.1rem', margin: 0, lineHeight: 1.75 }}>
              <li>Claim ownership of your recording or composition.</li>
              <li>Publish your audio without a signed licence.</li>
              <li>Share a label&apos;s private review notes with you — or yours with them.</li>
              <li>Let a label act without platform verification.</li>
            </ul>
          </div>
        </aside>
      </div>

      <div className="divider mt-8" />

      <h2>For labels</h2>
      <div className="grid grid-3 mt-6">
        <div className="card">
          <span className="section-index">Step 01</span>
          <h3 style={{ fontSize: 'var(--text-lg)' }}>Apply and get verified</h3>
          <p className="text-sm text-muted" style={{ margin: 0 }}>
            Register the label, complete the profile and upload a document that shows you represent it.
            Platform staff review every application by hand.
          </p>
        </div>
        <div className="card">
          <span className="section-index">Step 02</span>
          <h3 style={{ fontSize: 'var(--text-lg)' }}>Browse the verified feed</h3>
          <p className="text-sm text-muted" style={{ margin: 0 }}>
            Filter by genre, language, category and momentum. Every artist on the feed has signed an
            originality declaration. Verified labels can stream demo and final versions.
          </p>
        </div>
        <div className="card">
          <span className="section-index">Step 03</span>
          <h3 style={{ fontSize: 'var(--text-lg)' }}>Shortlist, message, propose</h3>
          <p className="text-sm text-muted" style={{ margin: 0 }}>
            Keep a private shortlist, message the artist directly, and send deal terms. Counters, declines
            and agreements all sit on one audited timeline.
          </p>
        </div>
      </div>

      <div className="panel mt-8" style={{ padding: 'clamp(1.5rem, 4vw, 2.5rem)' }}>
        <div className="row-between">
          <div>
            <h3 style={{ marginBottom: 'var(--space-2)' }}>Ready to start?</h3>
            <p className="text-sm text-muted" style={{ margin: 0 }}>
              Artist accounts are instant. Label accounts need a verification check first.
            </p>
          </div>
          <div className="row">
            <Link to="/register?role=artist" className="btn btn-primary">
              Artist account <ArrowRightIcon />
            </Link>
            <Link to="/register?role=label" className="btn btn-secondary">
              Label account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
