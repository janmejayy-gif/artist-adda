import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { EmptyState, Loading, SongCover, StatusBadge } from '../components/ui.jsx';
import { ArtistCard, LabelCard } from '../components/cards.jsx';
import { ArrowRightIcon, LockIcon, ShieldIcon, UploadIcon } from '../components/Icons.jsx';
import { formatDate, plural } from '../lib/format.js';

const FALLBACK_STATS = {
  artists: 0,
  verifiedLabels: 0,
  songs: 0,
  openSubmissions: 0,
  topGenres: [],
};

export default function Landing() {
  const [stats, setStats] = useState(FALLBACK_STATS);
  const [meta, setMeta] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [labels, setLabels] = useState([]);
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const results = await Promise.allSettled([
        api.get('/discover/stats'),
        api.get('/discover/meta'),
        api.get('/discover/songs?limit=4&sort=newest'),
        api.get('/discover/labels'),
        api.get('/discover/artists'),
      ]);
      if (cancelled) return;
      const [statsRes, metaRes, songsRes, labelsRes, artistsRes] = results;
      if (statsRes.status === 'fulfilled') setStats({ ...FALLBACK_STATS, ...statsRes.value });
      if (metaRes.status === 'fulfilled') setMeta(metaRes.value);
      if (songsRes.status === 'fulfilled') setSubmissions(songsRes.value.items || []);
      if (labelsRes.status === 'fulfilled') setLabels(labelsRes.value.items || []);
      if (artistsRes.status === 'fulfilled') setArtists(artistsRes.value.items || []);
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const announcement = meta?.platform?.announcement;
  const genres = meta?.genres?.slice(0, 12) || [];

  return (
    <>
      {announcement ? (
        <div style={{ background: 'var(--accent-soft)', borderBottom: '1px solid var(--accent-line)' }}>
          <div className="container" style={{ paddingBlock: '0.625rem', fontSize: 'var(--text-sm)' }}>
            <strong style={{ color: 'var(--accent)' }}>Platform notice</strong>{' '}
            <span className="text-muted">{announcement}</span>
          </div>
        </div>
      ) : null}

      <section className="hero">
        <div className="container hero-inner">
          <div>
            <span className="eyebrow">Independent music · A&amp;R desk</span>
            <h1 className="hero-title">
              Where unsigned songs meet the people who <em>sign</em> them.
            </h1>
            <p className="hero-lede">
              Artist Adda is a submission desk for original music. Upload a finished song, declare your
              rights, and put it in front of verified record labels — with your copyright untouched and
              every decision documented.
            </p>
            <div className="hero-actions">
              <Link to="/register?role=artist" className="btn btn-primary btn-lg">
                Submit your music <ArrowRightIcon />
              </Link>
              <Link to="/register?role=label" className="btn btn-secondary btn-lg">
                I represent a label
              </Link>
            </div>
            <div className="hero-foot">
              <LockIcon />
              <span>No ownership transfer, ever. Only licences you sign off on.</span>
            </div>
          </div>

          <aside className="ledger" aria-label="Latest public submissions">
            <div className="ledger-head">
              <span className="ledger-title">Public submission ledger</span>
              <span className="badge badge-accent badge-plain">
                <span className="spinner" style={{ width: 6, height: 6, borderWidth: 1 }} />
                live
              </span>
            </div>
            {loading ? (
              <div style={{ padding: 'var(--space-5)' }}>
                <Loading rows={3} label="Loading the ledger" />
              </div>
            ) : submissions.length ? (
              <ul className="ledger-list">
                {submissions.map((submission) => (
                  <li className="ledger-item" key={submission.id}>
                    <div style={{ minWidth: 0 }}>
                      <div className="ledger-song">
                        <span className="truncate">{submission.title}</span>
                      </div>
                      <div className="ledger-artist">
                        {submission.artist?.stageName || 'Artist'} · {submission.genre}
                      </div>
                    </div>
                    <div>
                      <StatusBadge status="SUBMITTED" />
                      <div className="ledger-meta">{formatDate(submission.submittedAt, { short: true })}</div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div style={{ padding: 'var(--space-6)' }}>
                <p className="mono-label" style={{ marginBottom: 'var(--space-3)' }}>
                  The desk is open
                </p>
                <p className="text-sm text-muted" style={{ marginBottom: 'var(--space-4)' }}>
                  No public submissions have been listed yet. Artists can choose to list a submission
                  publicly — until then, work is visible only to verified labels.
                </p>
                <Link to="/register?role=artist" className="btn btn-secondary btn-sm">
                  Be the first <ArrowRightIcon />
                </Link>
              </div>
            )}
            <div className="ledger-foot">
              <span>
                {stats.openSubmissions > 0
                  ? `${plural(stats.openSubmissions, 'submission')} open for review`
                  : 'Review queue empty'}
              </span>
              <Link to="/discover" style={{ color: 'var(--accent)' }}>
                Browse all
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <div className="container">
        <div className="stat-strip">
          <div className="stat">
            <span className="stat-value">{stats.artists}</span>
            <span className="stat-label">Artists on the adda</span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.verifiedLabels}</span>
            <span className="stat-label">Verified labels</span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.songs}</span>
            <span className="stat-label">Songs registered</span>
          </div>
          <div className="stat">
            <span className="stat-value">{stats.openSubmissions}</span>
            <span className="stat-label">Open for review</span>
          </div>
        </div>
      </div>

      <section className="quote-band">
        <div className="container">
          <div className="split">
            <div>
              <span className="eyebrow">Our position</span>
              <p className="manifesto">
                A song is not a lottery ticket. It is <em>property</em>, and the artist is the owner.
              </p>
            </div>
            <div>
              <p className="manifesto-copy">
                Most platforms bury rights language in a checkbox. Artist Adda is built the other way
                around: every submission carries a signed originality declaration, every label decision is
                recorded, and every deal is a licence with explicit terms.
              </p>
              <p className="manifesto-copy">
                Submitting does not move ownership. Signing an agreement does not move ownership either —
                it records the licence you agreed to, in your own name, with an audit trail.
              </p>
              <div className="row mt-6">
                <Link to="/how-it-works" className="btn btn-secondary">
                  Read the process <ArrowRightIcon />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">01 — The path</span>
              <h2>Three steps from bedroom to boardroom</h2>
            </div>
            <p className="text-sm text-muted" style={{ maxWidth: '38ch', margin: 0 }}>
              Nothing is published, forwarded or negotiated without you being able to see exactly where it
              stands.
            </p>
          </div>
          <div className="flow">
            <article className="flow-step">
              <span className="flow-num">01 / DECLARE</span>
              <h3>Register the work</h3>
              <p>
                Add the song, its credits and collaborators, then sign the originality declaration.
                Upload a demo or a final master — both stay private until you submit.
              </p>
            </article>
            <article className="flow-step">
              <span className="flow-num">02 / REVIEW</span>
              <h3>Verified labels listen</h3>
              <p>
                Only labels whose paperwork we have checked can open your track. They shortlist, pass, or
                raise their hand — and you see each move on the timeline.
              </p>
            </article>
            <article className="flow-step">
              <span className="flow-num">03 / NEGOTIATE</span>
              <h3>Agree on your terms</h3>
              <p>
                Counter-offers are logged term by term. An agreement only becomes active when you sign it
                yourself. Your copyright stays yours.
              </p>
            </article>
          </div>
        </div>
      </section>

      {genres.length ? (
        <section className="section-tight section-rule">
          <div className="container">
            <div className="section-head" style={{ marginBottom: 'var(--space-5)' }}>
              <div>
                <span className="section-index">02 — The vocabulary</span>
                <h2 style={{ fontSize: 'var(--text-xl)', marginBottom: 0 }}>What gets submitted here</h2>
              </div>
              <Link to="/discover" className="text-sm">
                Filter the catalogue <ArrowRightIcon />
              </Link>
            </div>
            <div className="genre-rail">
              {genres.map((genre) => (
                <Link className="genre-pill" key={genre} to={`/discover?genre=${encodeURIComponent(genre)}`}>
                  {genre}
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">03 — Public catalogue</span>
              <h2>Songs artists chose to list publicly</h2>
            </div>
            <Link to="/discover" className="btn btn-secondary btn-sm">
              Open discovery <ArrowRightIcon />
            </Link>
          </div>
          {loading ? (
            <Loading rows={2} />
          ) : submissions.length ? (
            <div className="grid grid-auto">
              {submissions.map((submission) => (
                <Link
                  key={submission.id}
                  to={`/discover?q=${encodeURIComponent(submission.title)}`}
                  className="artist-card"
                  style={{ textDecoration: 'none' }}
                >
                  <div className="row" style={{ gap: 'var(--space-3)' }}>
                    <SongCover src={submission.coverUrl} title={submission.title} />
                    <div className="flex-1" style={{ minWidth: 0 }}>
                      <h3 className="artist-name truncate">{submission.title}</h3>
                      <span className="artist-sub">{submission.artist?.stageName || 'Independent'}</span>
                    </div>
                  </div>
                  <div className="chip-row">
                    <span className="tag">{submission.genre}</span>
                    <span className="tag">{submission.language}</span>
                    <span className="tag">{submission.category}</span>
                  </div>
                  <div className="artist-card-foot">
                    <span>{formatDate(submission.submittedAt)}</span>
                    <span>
                      {submission.signals?.labelsInterested
                        ? `${submission.signals.labelsInterested} interested`
                        : 'Open for review'}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No public submissions yet"
              description="Artists can keep their submission visible to verified labels only, so an empty public catalogue is normal in the early days. The label feed is where the work lives."
              action={
                <Link to="/register?role=label" className="btn btn-secondary">
                  Apply as a label
                </Link>
              }
            />
          )}
        </div>
      </section>

      <section className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">04 — The demand side</span>
              <h2>Labels that passed verification</h2>
            </div>
            <Link to="/labels" className="text-sm">
              See the directory <ArrowRightIcon />
            </Link>
          </div>
          {labels.length ? (
            <div className="grid grid-auto">
              {labels.map((label) => (
                <LabelCard key={label.id} label={label} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No verified labels to show yet"
              description="We verify every label by hand before it can listen to submissions. The directory fills up as labels complete that check — we would rather show nothing than invent logos."
              action={
                <Link to="/register?role=label" className="btn btn-secondary">
                  Start label verification
                </Link>
              }
            />
          )}
        </div>
      </section>

      {artists.length ? (
        <section className="section section-rule">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="section-index">05 — Artist signals</span>
                <h2>Artists drawing label attention</h2>
              </div>
              <Link to="/artists" className="text-sm">
                All artists <ArrowRightIcon />
              </Link>
            </div>
            <div className="grid grid-auto">
              {artists.slice(0, 4).map((artist) => (
                <ArtistCard key={artist.id} artist={artist} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="container">
          <div className="panel" style={{ padding: 'clamp(1.5rem, 4vw, 3rem)' }}>
            <div className="split" style={{ alignItems: 'center' }}>
              <div>
                <span className="eyebrow">Start where you are</span>
                <h2 style={{ marginBottom: 'var(--space-3)' }}>
                  One song is enough to begin.
                </h2>
                <p className="text-sm text-muted" style={{ maxWidth: '46ch' }}>
                  You do not need a distributor, a manager or a following. You need a finished recording and
                  a clear claim over it. Both take one evening.
                </p>
                <div className="trust-strip">
                  <span>Free for artists</span>
                  <span>Manual label verification</span>
                  <span>Rights retained</span>
                </div>
              </div>
              <div className="stack">
                <Link to="/register?role=artist" className="btn btn-primary btn-lg btn-block">
                  <UploadIcon /> Create an artist account
                </Link>
                <Link to="/register?role=label" className="btn btn-secondary btn-lg btn-block">
                  <ShieldIcon /> Apply as a record label
                </Link>
                <p className="text-sm text-muted" style={{ margin: 0 }}>
                  Already registered? <Link to="/login">Sign in</Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
