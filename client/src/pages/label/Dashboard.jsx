import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge, ErrorState, Loading } from '../../components/ui.jsx';
import { BarChart, Distribution } from '../../components/charts.jsx';
import { ArrowRightIcon, ShieldIcon, VerifiedIcon } from '../../components/Icons.jsx';
import { REVIEW_LABELS, formatDate, plural, timeAgo } from '../../lib/format.js';

export default function LabelDashboard() {
  const auth = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, analyticsRes, reviewsRes] = await Promise.all([
        api.get('/labels/me'),
        api.get('/analytics/label'),
        api.get('/labels/me/reviews?limit=6'),
      ]);
      setProfileData(profileRes);
      setAnalytics(analyticsRes);
      setReviews(reviewsRes.items || []);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={4} label="Loading your dashboard" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} onRetry={load} />
      </div>
    );
  }

  const profile = profileData.profile;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Label workspace</span>
          <h1>{profile.labelName}</h1>
          <p>
            {profile.verified
              ? 'Verified. You can stream submissions, shortlist privately and send proposals.'
              : 'Verification pending — complete your profile and upload a document to unlock audio.'}
          </p>
        </div>
        <div className="page-head-actions">
          <Link to="/label/profile" className="btn btn-secondary">
            Label profile
          </Link>
          <Link to="/label/browse" className="btn btn-primary">
            Browse submissions <ArrowRightIcon />
          </Link>
        </div>
      </div>

      {!profile.verified ? (
        <div className="alert alert-warning">
          <ShieldIcon />
          <div className="flex-1">
            <strong>Audio is locked until verification is complete.</strong>
            <p className="text-sm" style={{ margin: '0.25rem 0 0' }}>
              {profile.verificationNote || 'Upload a document that shows you represent this label.'}
            </p>
          </div>
          <Link to="/label/profile" className="btn btn-sm btn-secondary">
            Complete verification
          </Link>
        </div>
      ) : (
        <div className="alert alert-success">
          <VerifiedIcon />
          <span>
            Verified {profile.verifiedAt ? formatDate(profile.verifiedAt) : ''} — audio and proposals are
            unlocked.
          </span>
        </div>
      )}

      <div className="metric-grid">
        <div className="metric">
          <span className="metric-label">Available now</span>
          <span className="metric-value">{profileData.stats.availableSubmissions}</span>
          <span className="metric-hint">open submissions</span>
        </div>
        <div className="metric">
          <span className="metric-label">Reviewed</span>
          <span className="metric-value">{analytics.totals.reviewed}</span>
          <span className="metric-hint">submissions opened</span>
        </div>
        <div className="metric">
          <span className="metric-label">Shortlisted</span>
          <span className="metric-value">{analytics.totals.shortlisted}</span>
          <span className="metric-hint">{plural(analytics.totals.interested, 'interest')}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Pipeline</span>
          <span className="metric-value">{analytics.totals.activeProposals}</span>
          <span className="metric-hint">{plural(analytics.totals.agreements, 'agreement')} signed</span>
        </div>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Recent reviews
              </h2>
              <Link to="/label/shortlist" className="text-sm">
                Full list <ArrowRightIcon />
              </Link>
            </div>
            <div className="panel-body">
              {reviews.length ? (
                <div className="stack-sm">
                  {reviews.map((item) => (
                    <Link
                      key={item.review.id}
                      to={`/label/submissions/${item.submission.id}`}
                      className="row-between"
                      style={{ color: 'var(--text)', paddingBlock: 'var(--space-2)' }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="text-sm truncate">{item.submission.title}</div>
                        <div className="field-hint">
                          {item.submission.artistStageName} · {item.submission.genre} ·{' '}
                          {timeAgo(item.review.updatedAt)}
                        </div>
                      </div>
                      <Badge
                        tone={
                          item.review.state === 'shortlisted'
                            ? 'success'
                            : item.review.state === 'interested'
                              ? 'accent'
                              : item.review.state === 'rejected'
                                ? 'danger'
                                : 'neutral'
                        }
                      >
                        {REVIEW_LABELS[item.review.state] || item.review.state}
                      </Badge>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="field-hint" style={{ marginBottom: 0 }}>
                  No submissions opened yet. The review feed is filtered by genre and language — start there.
                </p>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Review activity
              </h2>
              <span className="field-hint">last six months</span>
            </div>
            <div className="panel-body">
              <BarChart
                data={analytics.monthlyActivity || []}
                emptyLabel="No review activity recorded yet."
              />
            </div>
          </section>
        </div>

        <aside className="stack">
          <div className="panel">
            <div className="panel-header">
              <h3 className="mono-label" style={{ margin: 0 }}>
                Genres you review
              </h3>
            </div>
            <div className="panel-body">
              <Distribution
                data={(analytics.genreInterest || []).map((row) => ({ label: row.genre, count: row.count }))}
                emptyLabel="Open a few submissions to build this picture."
              />
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 className="mono-label" style={{ margin: 0 }}>
                Signing for
              </h3>
            </div>
            <div className="panel-body">
              <div className="chip-row">
                {(profile.genresOfInterest || []).map((genre) => (
                  <span className="tag" key={genre}>
                    {genre}
                  </span>
                ))}
                {(profile.languagesOfInterest || []).map((language) => (
                  <span className="tag" key={language}>
                    {language}
                  </span>
                ))}
              </div>
              <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                Artists see these preferences on your public label page. Keep them current in{' '}
                <Link to="/label/profile">your profile</Link>.
              </p>
            </div>
          </div>

          <div className="card" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)' }}>
            <h3 style={{ fontSize: 'var(--text-lg)' }}>How to review well</h3>
            <ul className="text-sm" style={{ paddingLeft: '1.1rem', margin: 0, lineHeight: 1.8 }}>
              <li>Shortlist means “keep this in view”, not “we will sign it”.</li>
              <li>Private notes never reach the artist — be candid.</li>
              <li>Interest notifies the artist and opens a conversation.</li>
              <li>Proposals are versioned; a counter keeps the full history.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
