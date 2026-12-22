import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '../components/Icons.jsx';

export function PrivacyPolicy() {
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: '720px' }}>
        <span className="section-index">Legal</span>
        <h1 className="heading-3">Privacy policy</h1>
        <p className="body-3 text-muted">
          Artist Adda collects only the account, profile, and submission metadata required to
          connect independent musicians with verified record labels.
        </p>
        <div className="stack mt-6">
          <div>
            <h2 className="heading-6">Audio and lyric privacy</h2>
            <p className="body-6 text-muted">
              Uploaded masters and demos are stored privately on disk and streamed only through
              authenticated, permission checked endpoints. Unverified labels cannot play your audio.
            </p>
          </div>
          <div>
            <h2 className="heading-6">Account data and deletion</h2>
            <p className="body-6 text-muted">
              We never sell artist or label contact details. You can update your profile or request
              removal of unpublished drafts at any time from your workspace.
            </p>
          </div>
        </div>
        <div className="mt-6">
          <Link to="/" className="btn btn-secondary btn-sm">
            Back to home <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function TermsOfUse() {
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: '720px' }}>
        <span className="section-index">Legal</span>
        <h1 className="heading-3">Terms of use</h1>
        <p className="body-3 text-muted">
          Submitting a song on Artist Adda never transfers copyright. Every agreement formed on the
          platform is a scoped licence that requires explicit artist consent.
        </p>
        <div className="stack mt-6">
          <div>
            <h2 className="heading-6">Originality declaration</h2>
            <p className="body-6 text-muted">
              Artists confirm that submitted recordings are original works or properly cleared with
              collaborators before entering the label review feed.
            </p>
          </div>
          <div>
            <h2 className="heading-6">Label verification and conduct</h2>
            <p className="body-6 text-muted">
              Record labels undergo manual verification before receiving audio access. Proposals and
              counter offers are recorded in an immutable audit trail.
            </p>
          </div>
        </div>
        <div className="mt-6">
          <Link to="/" className="btn btn-secondary btn-sm">
            Back to home <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}
