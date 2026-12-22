import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { EmptyState, Loading, SongCover, StatusBadge } from '../components/ui.jsx';
import { LabelCard } from '../components/cards.jsx';
import {
  ArrowRightIcon,
  ChartIcon,
  FileIcon,
  LockIcon,
  ShieldIcon,
  UploadIcon,
  VerifiedIcon,
} from '../components/Icons.jsx';
import { RevealSection } from '../components/RevealSection.jsx';
import { TaglineReveal } from '../components/TaglineReveal.jsx';
import { ListeningRoomPreview } from '../components/ListeningRoomPreview.jsx';
import { formatDate, formatDuration, plural } from '../lib/format.js';

const FALLBACK_STATS = {
  artists: 0,
  verifiedLabels: 0,
  songs: 0,
  openSubmissions: 0,
  topGenres: [],
};

const BENEFITS = [
  {
    icon: LockIcon,
    title: 'Zero copyright transfer',
    detail: 'Every submission stays in your name. Agreements record scoped licence terms, never ownership assignment.',
  },
  {
    icon: VerifiedIcon,
    title: 'Verified labels only',
    detail: 'Our staff checks label paperwork before granting audio playback, keeping unverified accounts out of your masters.',
  },
  {
    icon: FileIcon,
    title: 'Term by term audit trail',
    detail: 'Royalty splits, advances, territory, and counter offers are logged sequentially so nothing changes silently.',
  },
  {
    icon: ChartIcon,
    title: 'Direct engagement metrics',
    detail: 'Track views, verified listens, shortlists, and label interest in real time from your artist workspace.',
  },
];

const FAQS = [
  {
    q: 'Do I lose copyright when I submit a song?',
    a: 'No. Submitting a track records your originality declaration in your own name. Even signed agreements on Artist Adda are scoped licences that require your explicit consent.',
  },
  {
    q: 'Who can listen to my unreleased masters and demos?',
    a: 'Only record labels that have passed manual staff verification can stream private submissions. Unverified accounts see metadata only.',
  },
  {
    q: 'How much does Artist Adda cost for independent artists?',
    a: 'Creating an artist account, uploading recordings, and receiving label proposals is free for independent artists.',
  },
  {
    q: 'Can I withdraw a song after submitting it?',
    a: 'Yes. You can withdraw any submission at any point before a verified label opens formal negotiation.',
  },
  {
    q: 'How do label counter offers and deals work?',
    a: 'Labels propose royalty, advance, territory, and term duration in a versioned sheet. You can accept, counter, or decline with every version preserved.',
  },
  {
    q: 'Do I need a distributor or large following first?',
    a: 'No. You only need a finished recording or clear demo, accurate collaborator credits, and an originality declaration.',
  },
];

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

      {/* ---- Hero: one offer, one audience, one primary action ---- */}
      <section className="hero">
        <div className="container">
          <div className="hero-eyebrow-row">
            <span className="eyebrow">Independent music · Est. 2025</span>
            <span className="eyebrow">Artist to label marketplace</span>
          </div>

          <h1 className="hero-title">
            Independent voices,
            <br />
            extraordinary music
          </h1>

          <p className="hero-lede">
            Put your finished recording in front of verified record labels in one evening, with your
            copyright untouched and every label decision documented.
          </p>

          <div className="hero-actions">
            <Link to="/register?role=artist" className="btn btn-primary btn-lg button-md">
              Submit your music <ArrowRightIcon />
            </Link>
          </div>

          <div className="hero-foot">
            <LockIcon size={14} />
            <span className="caption-4">No ownership transfer, only licences you sign off on</span>
          </div>

          <ListeningRoomPreview
            submission={submissions[0]}
            openSubmissions={stats.openSubmissions}
          />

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

      {/* ---- Live platform figures ---- */}
      <div className="container">
        <div className="stat-strip">
          <Figure value={stats.artists} label="Artists on the adda" />
          <Figure value={stats.verifiedLabels} label="Verified labels" />
          <Figure value={stats.songs} label="Songs registered" />
          <Figure value={stats.openSubmissions} label="Open for review" />
        </div>
      </div>

      {/* ---- Problem to solution ---- */}
      <RevealSection className="quote-band">
        <div className="container">
          <div className="split">
            <div>
              <span className="section-index">Our position</span>
              <p className="manifesto">
                A song is not a lottery ticket. It is property, and the artist is the owner.
              </p>
            </div>
            <div>
              <p className="manifesto-copy body-3">
                Most platforms bury rights language inside a checkbox. Artist Adda is built the
                other way around: every submission carries a signed originality declaration, every
                label decision is recorded, and every deal is a licence with explicit terms.
              </p>
              <p className="manifesto-copy body-3">
                Submitting does not move ownership. Signing an agreement does not move ownership
                either. It records the licence you agreed to, in your own name, with an audit trail.
              </p>
              <div className="row mt-6">
                <Link to="/how-it-works" className="btn btn-secondary btn-sm button-sm">
                  Read the process <ArrowRightIcon />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* ---- Mandatory B11 Tagline Reveal ---- */}
      <TaglineReveal
        eyebrow="Built for working musicians"
        lines={[
          'Every submission stays yours.',
          'Every label decision is documented.',
        ]}
      />

      {/* ---- Outcome driven benefits ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">01 · Protection and clarity</span>
              <h2 className="heading-3">Why artists release through Artist Adda</h2>
            </div>
            <p className="body-6 text-muted" style={{ maxWidth: '38ch', margin: 0 }}>
              Built to replace cold email attachments and opaque demo inboxes with a verifiable
              listening room.
            </p>
          </div>
          <div className="benefits-grid">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <article className="benefit-card" key={benefit.title}>
                  <span className="benefit-icon-box" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <h3 className="title-2" style={{ margin: 0 }}>
                    {benefit.title}
                  </h3>
                  <p className="body-6 text-muted" style={{ margin: 0 }}>
                    {benefit.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </RevealSection>

      {/* ---- How it works ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">02 · The path</span>
              <h2 className="heading-3">Three steps from bedroom to boardroom</h2>
            </div>
            <p className="body-6 text-muted" style={{ maxWidth: '34ch', margin: 0 }}>
              Nothing is published, forwarded, or negotiated without you seeing where it stands.
            </p>
          </div>
          <div className="flow">
            <article className="flow-step">
              <span className="flow-num">01 / Declare</span>
              <h3 className="title-2">Register the work</h3>
              <p className="body-6 text-muted">
                Add the song, credits, and collaborators, then sign the originality declaration.
                Upload a demo or a final master; both stay private until you submit.
              </p>
            </article>
            <article className="flow-step">
              <span className="flow-num">02 / Review</span>
              <h3 className="title-2">Verified labels listen</h3>
              <p className="body-6 text-muted">
                Only labels whose paperwork we have checked can open your track. They shortlist,
                pass, or express interest, and you see every move on your timeline.
              </p>
            </article>
            <article className="flow-step">
              <span className="flow-num">03 / Negotiate</span>
              <h3 className="title-2">Agree on your terms</h3>
              <p className="body-6 text-muted">
                Counter offers are logged term by term. An agreement only becomes active when you
                sign it yourself, and your copyright remains yours.
              </p>
            </article>
          </div>
        </div>
      </RevealSection>

      {/* ---- Public catalogue ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">03 · Public catalogue</span>
              <h2 className="heading-3">Songs artists chose to list publicly</h2>
            </div>
            <Link to="/discover" className="btn btn-secondary btn-sm button-sm">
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
                    {formatDuration(submission.song?.durationSec) || '0:00'}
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
                <Link to="/register?role=label" className="btn btn-secondary button-sm">
                  Apply as a label
                </Link>
              }
            />
          )}
        </div>
      </RevealSection>

      {/* ---- Genre vocabulary ---- */}
      {genres.length ? (
        <RevealSection className="section-tight section-rule">
          <div className="container">
            <div className="section-head" style={{ marginBottom: 'var(--space-300)' }}>
              <div>
                <span className="section-index">04 · The vocabulary</span>
                <h2 className="heading-5">What gets submitted here</h2>
              </div>
              <Link to="/discover" className="caption-1">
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
        </RevealSection>
      ) : null}

      {/* ---- Curated featured artists ---- */}
      {featured.length ? (
        <RevealSection className="section section-rule">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="section-index">Featured</span>
                <h2 className="heading-3">Artists the platform is watching</h2>
              </div>
              <p className="body-6 text-muted" style={{ maxWidth: '32ch', margin: 0 }}>
                Curated by the platform team. Names and roles only, with no invented numbers.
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
        </RevealSection>
      ) : null}

      {/* ---- Artists ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">05 · Artists</span>
              <h2 className="heading-3">Drawing label attention</h2>
            </div>
            <Link to="/artists" className="caption-1">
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
                <Link to="/register?role=artist" className="btn btn-secondary button-sm">
                  Create an artist account
                </Link>
              }
            />
          )}
        </div>
      </RevealSection>

      {/* ---- Verified labels ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">06 · The demand side</span>
              <h2 className="heading-3">Labels that passed verification</h2>
            </div>
            <Link to="/labels" className="caption-1">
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
              description="We verify every label by hand before it can listen to submissions. The directory fills up as labels complete that check, and we never invent logos."
              action={
                <Link to="/register?role=label" className="btn btn-secondary button-sm">
                  Start label verification
                </Link>
              }
            />
          )}
        </div>
      </RevealSection>

      {/* ---- FAQ (AEO & objection handling) ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">07 · Questions</span>
              <h2 className="heading-3">Frequently asked questions</h2>
            </div>
            <p className="body-6 text-muted" style={{ maxWidth: '34ch', margin: 0 }}>
              Plain answers on copyright, verification, and licensing before you upload a track.
            </p>
          </div>
          <div className="faq-list">
            {FAQS.map((item) => (
              <article className="faq-item" key={item.q}>
                <h3 className="faq-question title-2">{item.q}</h3>
                <p className="faq-answer body-6">{item.a}</p>
              </article>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* ---- Risk reversal & Final CTA ---- */}
      <RevealSection className="section section-rule">
        <div className="container">
          <div className="split" style={{ alignItems: 'end' }}>
            <div>
              <span className="section-index">08 · Begin</span>
              <h2 className="heading-3" style={{ marginBottom: 'var(--space-100)' }}>
                One song is enough to begin
              </h2>
              <p className="body-6 text-muted" style={{ maxWidth: '46ch' }}>
                You do not need a distributor, a manager, or a following. You need a finished
                recording and a clear claim over it. Both take one evening.
              </p>
              <div className="trust-strip">
                <span>Free for artists</span>
                <span>Manual label verification</span>
                <span>Rights retained</span>
                <span>Withdraw before negotiation</span>
              </div>
            </div>
            <div className="stack">
              <Link to="/register?role=artist" className="btn btn-primary btn-lg btn-block button-md">
                <UploadIcon /> Submit your music
              </Link>
              <Link to="/register?role=label" className="btn btn-secondary btn-lg btn-block button-md">
                <ShieldIcon /> Apply as a record label
              </Link>
              <p className="caption-2 text-muted" style={{ margin: 0 }}>
                Already registered? <Link to="/login">Sign in</Link>
              </p>
            </div>
          </div>
        </div>
      </RevealSection>
    </>
  );
}
