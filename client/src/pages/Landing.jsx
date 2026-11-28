import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { EmptyState, Loading, SongCover, StatusBadge } from '../components/ui.jsx';
import { LabelCard } from '../components/cards.jsx';
import { ArrowRightIcon, LockIcon, ShieldIcon, UploadIcon } from '../components/Icons.jsx';
import { formatDate, formatDuration, plural } from '../lib/format.js';

const FALLBACK_STATS = {
  artists: 0,
  verifiedLabels: 0,
  songs: 0,
  openSubmissions: 0,
  topGenres: [],
};

/** A figure the platform can actually stand behind, or nothing. */
function Figure({ value, label }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export default function Landing() {
  const [stats, setStats] = useState(FALLBACK_STATS);
  const [meta, setMeta] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [labels, setLabels] = useState([]);
  const [artists, setArtists] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const results = await Promise.allSettled([
        api.get('/discover/stats'),
        api.get('/discover/meta'),
        api.get('/discover/songs?limit=5&sort=newest'),
        api.get('/discover/labels'),
        api.get('/discover/artists'),
        api.get('/discover/featured-artists'),
      ]);
      if (cancelled) return;
      const [statsRes, metaRes, songsRes, labelsRes, artistsRes, featuredRes] = results;
      if (statsRes.status === 'fulfilled') setStats({ ...FALLBACK_STATS, ...statsRes.value });
      if (metaRes.status === 'fulfilled') setMeta(metaRes.value);
      if (songsRes.status === 'fulfilled') setSubmissions(songsRes.value.items || []);
      if (labelsRes.status === 'fulfilled') setLabels(labelsRes.value.items || []);
      if (artistsRes.status === 'fulfilled') setArtists(artistsRes.value.items || []);
      if (featuredRes.status === 'fulfilled') setFeatured(featuredRes.value.items || []);
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const announcement = meta?.platform?.announcement;
  const genres = meta?.genres?.slice(0, 14) || [];

  return (
    <>
      {announcement ? (
        <div className="announce">
          <div className="container announce-inner">
            <span className="announce-label">Notice</span>
            <span>{announcement}</span>
          </div>
        </div>
      ) : null}

      {/* ---- masthead + hero ---- */}
      <section className="hero">
        <div className="container">
          <div className="hero-eyebrow-row">
            <span className="eyebrow">Independent music · Est. 2025</span>
            <span className="eyebrow">Artist-to-label marketplace</span>
          </div>

          <h1 className="hero-title">
            Independent voices.
            <br />
            <em>Extraordinary</em> music.
          </h1>

          <p className="hero-lede">
            Your music deserves to be heard by the people who can take it further. Upload a finished
            song, declare your rights, and put it in front of verified record labels — with your
            copyright untouched and every decision documented.
          </p>

          <div className="hero-actions">
            <Link to="/register?role=artist" className="btn btn-primary btn-lg">
              Submit your music <ArrowRightIcon />
            </Link>
            <Link to="/discover" className="btn btn-secondary btn-lg">
              Explore the catalogue
            </Link>
          </div>

          <div className="hero-foot">
            <LockIcon size={13} /> <span>No ownership transfer, ever. Only licences you sign off on.</span>
          </div>

          <div className="hero-frame">
            <img
              src="/videos/artist-adda-intro-poster.jpg"
              alt="Artist Adda — an abstract monochrome waveform, the platform's editorial mark"
              width="1920"
              height="1080"
            />
            <div className="hero-frame-caption">
              <span>The listening room</span>
              <span>{plural(stats.openSubmissions, 'submission')} open for review</span>
            </div>
          </div>

          <nav className="hero-cats" aria-label="Explore">
            <Link className="hero-cat" to="/artists">
              Artists<span className="hero-cat-count">{stats.artists}</span>
            </Link>
            <Link className="hero-cat" to="/discover">
              Music<span className="hero-cat-count">{stats.songs}</span>
            </Link>
            <Link className="hero-cat" to="/labels">
              Labels<span className="hero-cat-count">{stats.verifiedLabels}</span>
            </Link>
          </nav>
        </div>
      </section>

      {/* ---- ledger figures ---- */}
      <div className="container">
        <div className="stat-strip">
          <Figure value={stats.artists} label="Artists on the adda" />
          <Figure value={stats.verifiedLabels} label="Verified labels" />
          <Figure value={stats.songs} label="Songs registered" />
          <Figure value={stats.openSubmissions} label="Open for review" />
        </div>
      </div>

      {/* ---- position ---- */}
      <section className="quote-band">
        <div className="container">
          <div className="split">
            <div>
              <span className="section-index">Our position</span>
              <p className="manifesto">
                A song is not a lottery ticket. It is <em>property</em>, and the artist is the owner.
              </p>
            </div>
            <div>
              <p className="manifesto-copy">
                Most platforms bury rights language in a checkbox. Artist Adda is built the other way
                around: every submission carries a signed originality declaration, every label decision
                is recorded, and every deal is a licence with explicit terms.
              </p>
              <p className="manifesto-copy">
                Submitting does not move ownership. Signing an agreement does not move ownership
                either — it records the licence you agreed to, in your own name, with an audit trail.
              </p>
              <div className="row mt-6">
                <Link to="/how-it-works" className="btn btn-secondary btn-sm">
                  Read the process <ArrowRightIcon />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---- process ---- */}
      <section className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">01 — The path</span>
              <h2>Three steps from bedroom to boardroom</h2>
            </div>
            <p className="text-sm text-muted" style={{ maxWidth: '34ch', margin: 0 }}>
              Nothing is published, forwarded or negotiated without you being able to see exactly where
              it stands.
            </p>
          </div>
          <div className="flow">
            <article className="flow-step">
              <span className="flow-num">01 / Declare</span>
              <h3>Register the work</h3>
              <p>
                Add the song, its credits and collaborators, then sign the originality declaration.
                Upload a demo or a final master — both stay private until you submit.
              </p>
            </article>
            <article className="flow-step">
              <span className="flow-num">02 / Review</span>
              <h3>Verified labels listen</h3>
              <p>
                Only labels whose paperwork we have checked can open your track. They shortlist, pass,
                or raise their hand — and you see each move on the timeline.
              </p>
            </article>
            <article className="flow-step">
              <span className="flow-num">03 / Negotiate</span>
              <h3>Agree on your terms</h3>
              <p>
                Counter-offers are logged term by term. An agreement only becomes active when you sign
                it yourself. Your copyright stays yours.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ---- public catalogue as a ruled listing ---- */}
      <section className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">02 — Public catalogue</span>
              <h2>Songs artists chose to list publicly</h2>
            </div>
            <Link to="/discover" className="btn btn-secondary btn-sm">
              Open discovery <ArrowRightIcon />
            </Link>
          </div>

          {loading ? (
            <Loading rows={4} />
          ) : submissions.length ? (
            <ol className="music-list">
              {submissions.map((submission, index) => (
                <li className="music-row" key={submission.id}>
                  <span className="music-index">{String(index + 1).padStart(2, '0')}</span>
                  <SongCover src={submission.coverUrl} title={submission.title} size="lg" />
                  <div className="music-main">
                    <Link
                      to={`/discover?q=${encodeURIComponent(submission.title)}`}
                      className="music-title"
                    >
                      {submission.title}
                    </Link>
                    <span className="music-artist">{submission.artist?.stageName || 'Independent'}</span>
                  </div>
                  <span className="music-meta">{submission.genre}</span>
                  <span className="music-meta">{submission.language}</span>
                  <span className="music-meta music-meta-num">
                    {formatDuration(submission.song?.durationSec) || '—'}
                  </span>
                  <span className="music-meta">
                    {formatDate(submission.submittedAt, { short: true })}
                  </span>
                  <span className="music-state">
                    <StatusBadge status={submission.status} />
                  </span>
                </li>
              ))}
            </ol>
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

      {/* ---- genre vocabulary ---- */}
      {genres.length ? (
        <section className="section-tight section-rule">
          <div className="container">
            <div className="section-head" style={{ marginBottom: 'var(--space-6)' }}>
              <div>
                <span className="section-index">03 — The vocabulary</span>
                <h2 style={{ fontSize: 'var(--text-xl)' }}>What gets submitted here</h2>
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

      {/* ---- curated featured artists ---- */}
      {featured.length ? (
        <section className="section section-rule">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="section-index">Featured</span>
                <h2>Artists the platform is watching</h2>
              </div>
              <p className="text-sm text-muted" style={{ maxWidth: '32ch', margin: 0 }}>
                Curated by the platform team. Names and roles only — no invented numbers.
              </p>
            </div>
            <div className="editorial-grid">
              {featured.map((entry) => {
                const Tag = entry.profileId ? Link : 'div';
                const tagProps = entry.profileId ? { to: `/artists/${entry.profileId}` } : {};
                return (
                  <Tag className="editorial-tile" key={entry.id} {...tagProps}>
                    <div className="editorial-portrait" aria-hidden="true">
                      {entry.avatarUrl ? (
                        <img src={entry.avatarUrl} alt="" loading="lazy" />
                      ) : (
                        <span className="editorial-initial">
                          {(entry.name || '?').slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <h3 className="editorial-name">{entry.name}</h3>
                    <div className="editorial-meta">
                      <span>{entry.role || 'Artist'}</span>
                      {entry.city ? <span>{entry.city}</span> : null}
                      {entry.isPlaceholder ? <span className="tag">Open slot</span> : null}
                    </div>
                    {entry.note ? <p className="artist-bio">{entry.note}</p> : null}
                    {entry.profileId ? (
                      <span className="editorial-link">
                        View profile <ArrowRightIcon />
                      </span>
                    ) : null}
                  </Tag>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* ---- artists ---- */}
      <section className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">04 — Artists</span>
              <h2>Drawing label attention</h2>
            </div>
            <Link to="/artists" className="text-sm">
              All artists <ArrowRightIcon />
            </Link>
          </div>
          {artists.length ? (
            <div className="editorial-grid">
              {artists.slice(0, 4).map((artist, index) => (
                <Link
                  to={`/artists/${artist.id}`}
                  className={`editorial-tile editorial-tile-${index % 4}`}
                  key={artist.id}
                >
                  <div className="editorial-portrait" aria-hidden="true">
                    {artist.avatarUrl ? (
                      <img src={artist.avatarUrl} alt="" loading="lazy" />
                    ) : (
                      <span className="editorial-initial">
                        {(artist.stageName || '?').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <h3 className="editorial-name">{artist.stageName}</h3>
                  <div className="editorial-meta">
                    <span>{(artist.genres || []).slice(0, 2).join(' · ') || 'Independent'}</span>
                    {artist.city ? <span>{artist.city}</span> : null}
                  </div>
                  {artist.bio ? <p className="artist-bio">{artist.bio.slice(0, 140)}</p> : null}
                  <span className="editorial-link">
                    View profile <ArrowRightIcon />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No artist profiles yet"
              description="Artist profiles appear here once artists register and complete their details. We do not invent artists to fill this space."
              action={
                <Link to="/register?role=artist" className="btn btn-secondary">
                  Create an artist account
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* ---- labels ---- */}
      <section className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">05 — The demand side</span>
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

      {/* ---- start ---- */}
      <section className="section section-rule">
        <div className="container">
          <div className="split" style={{ alignItems: 'end' }}>
            <div>
              <span className="section-index">06 — Begin</span>
              <h2 style={{ fontSize: 'clamp(1.75rem, 4vw, 3rem)', marginBottom: 'var(--space-3)' }}>
                One song is enough to begin.
              </h2>
              <p className="text-sm text-muted" style={{ maxWidth: '46ch' }}>
                You do not need a distributor, a manager or a following. You need a finished recording
                and a clear claim over it. Both take one evening.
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
      </section>
    </>
  );
}
