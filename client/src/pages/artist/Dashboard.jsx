import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge, EmptyState, ErrorState, Loading, StatusBadge } from '../../components/ui.jsx';
import { BarChart, StatusColumns } from '../../components/charts.jsx';
import { ArrowRightIcon, MusicIcon, UploadIcon } from '../../components/Icons.jsx';
import { formatDate, plural, timeAgo } from '../../lib/format.js';

const STATUS_ORDER = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'LABEL_INTERESTED', 'NEGOTIATION', 'REJECTED', 'CLOSED'];

export default function ArtistDashboard() {
  const auth = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, submissionsRes, songsRes] = await Promise.all([
        api.get('/analytics/artist'),
        api.get('/submissions/mine?limit=20'),
        api.get('/songs/mine'),
      ]);
      setAnalytics(analyticsRes);
      setSubmissions(submissionsRes.items || []);
      setSongs(songsRes.items || []);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const unsubmitted = songs.filter((song) => !song.submission);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Artist workspace</span>
          <h1>Good to see you, {auth.artist?.stageName || auth.user?.name}</h1>
          <p>
            Everything a label can act on lives here. Your catalogue, its review status, and the signals
            coming back.
          </p>
        </div>
        <div className="page-head-actions">
          <Link to="/artist/profile" className="btn btn-secondary">
            Edit profile
          </Link>
          <Link to="/artist/songs/new" className="btn btn-primary">
            <UploadIcon /> New song
          </Link>
        </div>
      </div>

      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {loading ? (
        <Loading rows={4} label="Loading your dashboard" />
      ) : (
        <>
          <div className="metric-grid">
            <div className="metric">
              <span className="metric-label">Submissions</span>
              <span className="metric-value">{analytics?.totals.submissions ?? 0}</span>
              <span className="metric-hint">all time</span>
            </div>
            <div className="metric">
              <span className="metric-label">Label views</span>
              <span className="metric-value">{analytics?.totals.labelViews ?? 0}</span>
              <span className="metric-hint">times a label opened a submission</span>
            </div>
            <div className="metric">
              <span className="metric-label">Listens</span>
              <span className="metric-value">{analytics?.totals.listens ?? 0}</span>
              <span className="metric-hint">streams by verified labels</span>
            </div>
            <div className="metric">
              <span className="metric-label">Interest</span>
              <span className="metric-value">{analytics?.totals.interests ?? 0}</span>
              <span className="metric-hint">{plural(analytics?.totals.shortlists ?? 0, 'shortlist')}</span>
            </div>
          </div>

          <div className="split">
            <div className="stack-lg">
              <section>
                <div className="row-between mb-4">
                  <h2 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>Your submissions</h2>
                  <span className="mono-label">{plural(submissions.length, 'submission')}</span>
                </div>
                {submissions.length ? (
                  <div className="stack">
                    {submissions.map((submission) => (
                      <article className="submission-card" key={submission.id}>
                        <div className="flex-1" style={{ minWidth: 0 }}>
                          <Link to={`/artist/submissions/${submission.id}`} className="submission-title">
                            {submission.title}
                          </Link>
                          <div className="submission-meta">
                            <span>{submission.genre}</span>
                            <span className="dot-sep">{submission.language}</span>
                            <span className="dot-sep">submitted {timeAgo(submission.submittedAt)}</span>
                          </div>
                          <div className="row row-tight mt-2">
                            <span className="pill-count">{submission.stats.views} views</span>
                            <span className="pill-count">{submission.stats.listens} listens</span>
                            <span className="pill-count">{submission.stats.interests} interested</span>
                          </div>
                        </div>
                        <div className="row row-tight">
                          <StatusBadge status={submission.status} />
                          <Link to={`/artist/submissions/${submission.id}`} className="btn btn-sm btn-secondary">
                            Open
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No submissions yet"
                    description="Register a song, sign the declaration, and submit it to the verified label feed. It stays private until you do."
                    action={
                      <Link to="/artist/songs/new" className="btn btn-primary">
                        Register your first song
                      </Link>
                    }
                  />
                )}
              </section>

              <section>
                <div className="row-between mb-4">
                  <h2 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>Catalogue</h2>
                  <Link to="/artist/songs/new" className="text-sm">
                    Add a song <ArrowRightIcon />
                  </Link>
                </div>
                {songs.length ? (
                  <div className="stack">
                    {songs.map((song) => (
                      <article className="submission-card" key={song.id}>
                        <MusicIcon />
                        <div className="flex-1" style={{ minWidth: 0 }}>
                          <Link to={`/artist/songs/${song.id}`} className="submission-title">
                            {song.title}
                          </Link>
                          <div className="submission-meta">
                            <span>{song.genre}</span>
                            <span className="dot-sep">{song.language}</span>
                            <span className="dot-sep">
                              {song.audio?.final?.available
                                ? 'final master'
                                : song.audio?.demo?.available
                                  ? 'demo only'
                                  : 'no audio'}
                            </span>
                            {!song.copyright?.complete ? (
                              <span className="dot-sep text-danger">declaration incomplete</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="row row-tight">
                          {song.submission ? (
                            <StatusBadge status={song.submission.status} />
                          ) : (
                            <Badge tone="warning">Not submitted</Badge>
                          )}
                          <Link to={`/artist/songs/${song.id}`} className="btn btn-sm btn-secondary">
                            Edit
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Your catalogue is empty"
                    description="A song is just metadata and audio until you submit it. Start with the recording you are proudest of."
                  />
                )}
              </section>
            </div>

            <aside className="stack">
              <div className="panel">
                <div className="panel-header">
                  <h3 className="mono-label" style={{ margin: 0 }}>
                    Where things stand
                  </h3>
                </div>
                <div className="panel-body">
                  <StatusColumns counts={analytics?.statusCounts || {}} order={STATUS_ORDER} />
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3 className="mono-label" style={{ margin: 0 }}>
                    Submissions by month
                  </h3>
                </div>
                <div className="panel-body">
                  <BarChart
                    data={analytics?.monthlySubmissions || []}
                    emptyLabel="No submissions in the last six months."
                  />
                </div>
              </div>

              {unsubmitted.length ? (
                <div className="panel">
                  <div className="panel-header">
                    <h3 className="mono-label" style={{ margin: 0 }}>
                      Waiting to be sent
                    </h3>
                    <span className="pill-count">{unsubmitted.length}</span>
                  </div>
                  <div className="panel-body stack-sm">
                    {unsubmitted.slice(0, 4).map((song) => (
                      <Link
                        key={song.id}
                        to={`/artist/songs/${song.id}`}
                        className="row-between text-sm"
                        style={{ color: 'var(--text)' }}
                      >
                        <span className="truncate">{song.title}</span>
                        <ArrowRightIcon />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="card" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)' }}>
                <h3 style={{ fontSize: 'var(--text-lg)' }}>A stronger submission</h3>
                <ul className="text-sm" style={{ paddingLeft: '1.1rem', margin: 0, lineHeight: 1.8 }}>
                  <li>Complete credits — composer, lyricist, producer, mix and master.</li>
                  <li>Upload a final master alongside the demo.</li>
                  <li>Write a two-line pitch about where the song belongs.</li>
                </ul>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
