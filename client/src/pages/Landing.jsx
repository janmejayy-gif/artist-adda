import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api/client.js';
import { EmptyState, Loading, SongCover, StatusBadge } from '../components/ui.jsx';
import { LabelCard } from '../components/cards.jsx';
import {
  ArrowRightIcon,
  ChartIcon,
  CheckIcon,
  DiscIcon,
  FileIcon,
  LockIcon,
  MessageIcon,
  MusicIcon,
  ShieldIcon,
  UploadIcon,
  VerifiedIcon,
} from '../components/Icons.jsx';
import { ListeningRoomPreview } from '../components/ListeningRoomPreview.jsx';
import { MotionItem, MotionStagger, RevealSection, STUDIO_EASE } from '../components/RevealSection.jsx';
import { formatDate, formatDuration } from '../lib/format.js';

const FALLBACK_STATS = {
  artists: 0,
  verifiedLabels: 0,
  songs: 0,
  openSubmissions: 0,
  topGenres: [],
};

const CAPABILITIES = [
  {
    code: '01 / Rights',
    icon: LockIcon,
    title: 'Originality declaration',
    detail: 'Sign a timestamped declaration of authorship and credits before your track enters the feed.',
  },
  {
    code: '02 / Audio',
    icon: MusicIcon,
    title: 'Demo and final master',
    detail: 'Store both your rough demo and finished master privately until you decide to submit.',
  },
  {
    code: '03 / Access',
    icon: VerifiedIcon,
    title: 'Verified labels only',
    detail: 'Every record label is checked by staff before receiving authenticated audio playback.',
  },
  {
    code: '04 / Visibility',
    icon: ShieldIcon,
    title: 'Private or public control',
    detail: 'Keep releases visible only to verified labels, invite specific teams, or list openly.',
  },
  {
    code: '05 / Review',
    icon: DiscIcon,
    title: 'Real time review status',
    detail: 'Watch every transition from submitted to shortlisted without guessing where your song sits.',
  },
  {
    code: '06 / Thread',
    icon: MessageIcon,
    title: 'Direct label conversations',
    detail: 'When a label expresses interest, a dedicated thread opens right beside the submission.',
  },
  {
    code: '07 / Deals',
    icon: FileIcon,
    title: 'Versioned term sheets',
    detail: 'Royalty, advance, territory, and counter offers are preserved term by term in an audit trail.',
  },
  {
    code: '08 / Signals',
    icon: ChartIcon,
    title: 'Engagement analytics',
    detail: 'Measure label views, verified streams, shortlists, and interest signals from one desk.',
  },
];

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Register the work',
    detail: 'Add your song, lyrics, collaborator splits, and signed originality declaration in one sitting.',
  },
  {
    num: '02',
    title: 'Choose who listens',
    detail: 'Submit to all verified labels, list in the public catalogue, or restrict to invited labels.',
  },
  {
    num: '03',
    title: 'Track label signals',
    detail: 'See verified listens, shortlists, and passes immediately as labels review your recording.',
  },
  {
    num: '04',
    title: 'Sign on your terms',
    detail: 'Negotiate advances and royalties openly. Agreements activate only with your consent and keep copyright yours.',
  },
];

const MARQUEE_WORDS = ['Declare', 'Submit', 'Listen', 'Shortlist', 'Negotiate', 'License'];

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

      {/* ---- Hero (#top) ---- */}
      <section className="kadots-hero" id="top">
        <div className="container">
          <div className="kadots-hero-grid">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: STUDIO_EASE }}
            >
              <div className="kadots-hero-kicker">
                <span className="kadots-hero-dot" aria-hidden="true" />
                <span>Independent music · Rights first</span>
              </div>

              <h1 className="kadots-hero-title">
                Independent voices.
                <br />
                <span className="red-text">Extraordinary</span> music.
              </h1>

              <p className="kadots-hero-sub">
                Put your finished recording in front of verified record labels in one evening, with
                your copyright untouched and every label decision documented.
              </p>

              <div className="hero-actions">
                <Link to="/register?role=artist" className="btn btn-primary btn-lg button-md">
                  Submit your music <ArrowRightIcon />
                </Link>
                <Link to="/discover" className="btn btn-secondary btn-lg button-md">
                  Explore the catalogue
                </Link>
              </div>

              <div className="hero-foot">
                <LockIcon size={14} />
                <span className="caption-4">No ownership transfer, only licences you sign off on</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: STUDIO_EASE }}
            >
              <ListeningRoomPreview
                submission={submissions[0]}
                openSubmissions={stats.openSubmissions}
              />
            </motion.div>
          </div>

          <div className="kadots-hero-meta">
            <nav className="row" style={{ gap: 'var(--space-6)' }} aria-label="Explore">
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
            <span>01 / Artist to label marketplace</span>
          </div>
        </div>
      </section>

      {/* ---- Marquee ---- */}
      <section className="marquee-section" aria-label="Artist Adda workflow">
        <div className="marquee">
          <div className="marquee-track">
            {[0, 1].map((dup) => (
              <div className="row" style={{ gap: 0 }} key={dup} aria-hidden={dup === 1}>
                {MARQUEE_WORDS.map((word) => (
                  <span className="marquee-item" key={`${dup}-${word}`}>
                    <span>{word}</span>
                    <span className="marquee-dot">•</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Live platform ledger ---- */}
      <div className="container">
        <div className="stat-strip">
          <Figure value={stats.artists} label="Artists on the adda" />
          <Figure value={stats.verifiedLabels} label="Verified labels" />
          <Figure value={stats.songs} label="Songs registered" />
          <Figure value={stats.openSubmissions} label="Open for review" />
        </div>
      </div>

      {/* ---- What we built (4-column ruled grid) ---- */}
      <RevealSection className="section section-rule" id="capabilities">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">Platform capabilities</span>
              <h2 className="heading-3">
                Everything your <span className="red-text">release</span> needs
              </h2>
            </div>
            <p className="body-6 text-muted" style={{ maxWidth: '38ch', margin: 0 }}>
              Built to replace cold email attachments and opaque demo inboxes with a verifiable
              listening room.
            </p>
          </div>

          <MotionStagger className="service-grid">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <MotionItem className="service-card" key={item.code}>
                  <div className="service-top">
                    <span>{item.code}</span>
                    <Icon size={16} />
                  </div>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                </MotionItem>
              );
            })}
          </MotionStagger>
        </div>
      </RevealSection>

      {/* ---- Sequential Journey (4-step band) ---- */}
      <RevealSection className="journey-band" id="journey">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">The release path</span>
              <h2 className="heading-3">
                Not just an upload. <span className="red-text">A documented path.</span>
              </h2>
            </div>
            <p className="body-6 text-muted" style={{ maxWidth: '36ch', margin: 0 }}>
              Nothing is published, forwarded, or negotiated without you seeing where it stands.
            </p>
          </div>

          <MotionStagger className="journey-steps">
            {JOURNEY_STEPS.map((step) => (
              <MotionItem className="journey-step" key={step.num}>
                <span className="step-number">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </RevealSection>

      {/* ---- Public catalogue ---- */}
      <section className="section" id="sound">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">Public catalogue</span>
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
              description="Artists often keep tracks visible to verified labels only. Register as a label to review private submissions."
              action={
                <Link to="/register?role=label" className="btn btn-secondary button-sm">
                  Apply as a label
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* ---- Genre vocabulary ---- */}
      {genres.length ? (
        <section className="section-tight section-rule">
          <div className="container">
            <div className="section-head" style={{ marginBottom: 'var(--space-300)' }}>
              <div>
                <span className="section-index">Genres</span>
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
        </section>
      ) : null}

      {/* ---- Curated featured artists ---- */}
      {featured.length ? (
        <section className="section section-rule">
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
                        <img src={entry.avatarUrl} alt="" width={320} height={320} loading="lazy" />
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

      {/* ---- Artists ---- */}
      <section className="section section-rule" id="artists">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">Artists</span>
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
                      <img src={artist.avatarUrl} alt="" width={320} height={320} loading="lazy" />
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
              description="Create an artist account and complete your profile to appear in the public directory."
              action={
                <Link to="/register?role=artist" className="btn btn-secondary button-sm">
                  Create an artist account
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* ---- Verified labels ---- */}
      <section className="section section-rule" id="labels">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">Verified labels</span>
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
              title="No verified labels yet"
              description="Submit your label credentials for staff review to unlock the private listening room."
              action={
                <Link to="/register?role=label" className="btn btn-secondary button-sm">
                  Start label verification
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* ---- Position / Mindset ---- */}
      <section className="quote-band" id="position">
        <div className="container">
          <div className="split">
            <div>
              <span className="section-index">Our position</span>
              <p className="manifesto">
                A song is not a lottery ticket. It is <span className="red-text">property</span>,
                and the artist is the owner.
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

          <div className="kadots-pillars">
            <div className="kadots-pillar">
              <span className="kadots-pillar-num">01 / Artist first</span>
              <h3>Rights stay yours</h3>
              <p>Every agreement is a scoped licence with dual consent, never a copyright buyout.</p>
            </div>
            <div className="kadots-pillar">
              <span className="kadots-pillar-num">02 / Verified labels</span>
              <h3>Staff checked access</h3>
              <p>Only labels with verified credentials can stream unreleased masters and demos.</p>
            </div>
            <div className="kadots-pillar">
              <span className="kadots-pillar-num">03 / Audit trail</span>
              <h3>Every move logged</h3>
              <p>Views, shortlists, counter offers, and signatures are recorded in chronological order.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---- FAQ ---- */}
      <RevealSection className="section section-rule" id="faqs">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="section-index">Questions</span>
              <h2 className="heading-3">Frequently asked questions</h2>
            </div>
            <p className="body-6 text-muted" style={{ maxWidth: '34ch', margin: 0 }}>
              Plain answers on copyright, verification, and licensing before you upload a track.
            </p>
          </div>
          <MotionStagger className="faq-list">
            {FAQS.map((item) => (
              <MotionItem className="faq-item" key={item.q}>
                <h3 className="faq-question title-2">{item.q}</h3>
                <p className="faq-answer body-6">{item.a}</p>
              </MotionItem>
            ))}
          </MotionStagger>
        </div>
      </RevealSection>

      {/* ---- Final CTA ---- */}
      <section className="section section-rule" id="begin">
        <div className="container">
          <div className="split" style={{ alignItems: 'end' }}>
            <div>
              <span className="section-index">Get started</span>
              <h2 className="heading-3" style={{ marginBottom: 'var(--space-100)' }}>
                One song is enough to <span className="red-text">begin</span>
              </h2>
              <p className="body-6 text-muted" style={{ maxWidth: '46ch' }}>
                You do not need a distributor, a manager, or a following. You need a finished
                recording and a clear claim over it. Both take one evening.
              </p>
              <div className="trust-strip">
                <span>
                  <CheckIcon size={14} /> Free for artists
                </span>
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
      </section>
    </>
  );
}
