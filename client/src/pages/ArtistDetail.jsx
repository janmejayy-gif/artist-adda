import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Avatar, EmptyState, ErrorState, Loading, SongCover } from '../components/ui.jsx';
import { ArrowUpRightIcon, VerifiedIcon } from '../components/Icons.jsx';
import { formatDate, plural } from '../lib/format.js';

const SOCIAL_LABELS = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  spotify: 'Spotify',
  soundcloud: 'SoundCloud',
  x: 'X',
  website: 'Website',
};

export default function ArtistDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/artists/${id}`)
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={3} label="Loading artist" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} />
        <Link to="/artists" className="btn btn-secondary mt-4">
          Back to artists
        </Link>
      </div>
    );
  }

  const { profile, submissions = [] } = data;
  const socials = Object.entries(profile.socials || {}).filter(([, value]) => Boolean(value));

  return (
    <div className="container">
      <div
        className="section-rule"
        style={{
          height: 180,
          background: profile.coverUrl
            ? `center/cover url(${profile.coverUrl})`
            : 'radial-gradient(circle at 20% 20%, var(--accent-soft), transparent 55%), var(--surface-sunken)',
          borderBottom: '1px solid var(--border)',
        }}
        aria-hidden="true"
      />
      <div className="row-between" style={{ alignItems: 'flex-end', marginTop: '-3rem', marginBottom: 'var(--space-8)' }}>
        <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'flex-end' }}>
          <Avatar name={profile.stageName} src={profile.avatarUrl} size="xl" />
          <div style={{ paddingBottom: '0.5rem' }}>
            <h1 style={{ marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {profile.stageName}
              {profile.isVerified ? (
                <span className="badge badge-success">
                  <VerifiedIcon /> Verified
                </span>
              ) : null}
            </h1>
            <span className="artist-sub">
              {[profile.city, profile.country, profile.languages?.[0]].filter(Boolean).join(' · ') ||
                'Independent artist'}
            </span>
          </div>
        </div>
        <div className="row">
          {socials.slice(0, 2).map(([key, value]) => (
            <a
              key={key}
              href={value}
              className="btn btn-sm btn-secondary"
              target="_blank"
              rel="noreferrer noopener"
            >
              {SOCIAL_LABELS[key] || key} <ArrowUpRightIcon />
            </a>
          ))}
        </div>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section>
            <h2 style={{ fontSize: 'var(--text-xl)' }}>About</h2>
            {profile.tagline ? <p className="lede">{profile.tagline}</p> : null}
            <p className="text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
              {profile.bio || 'This artist has not written a biography yet.'}
            </p>
            <div className="chip-row mt-4">
              {(profile.genres || []).map((genre) => (
                <span className="tag" key={genre}>
                  {genre}
                </span>
              ))}
              {(profile.languages || []).map((language) => (
                <span className="tag" key={language}>
                  {language}
                </span>
              ))}
            </div>
            {(profile.skills || []).length ? (
              <div className="mt-4">
                <span className="mono-label">Skills</span>
                <div className="chip-row mt-2">
                  {profile.skills.map((skill) => (
                    <span className="tag" key={skill}>
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section>
            <div className="row-between mb-4">
              <h2 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>Public catalogue</h2>
              <span className="mono-label">{plural(submissions.length, 'song')}</span>
            </div>
            {submissions.length ? (
              <div className="stack">
                {submissions.map((submission) => (
                  <article className="submission-card" key={submission.id}>
                    <SongCover src={submission.song?.coverUrl} title={submission.title} />
                    <div className="flex-1" style={{ minWidth: 0 }}>
                      <span className="submission-title">{submission.title}</span>
                      <div className="submission-meta">
                        <span>{submission.genre}</span>
                        <span className="dot-sep">{submission.language}</span>
                        <span className="dot-sep">{submission.category}</span>
                        <span className="dot-sep">{formatDate(submission.submittedAt, { short: true })}</span>
                      </div>
                    </div>
                    <Link
                      to={`/discover?q=${encodeURIComponent(submission.title)}`}
                      className="btn btn-sm btn-secondary"
                    >
                      View
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No public songs yet"
                description="This artist keeps their submissions inside the verified label feed. Public listing is optional."
              />
            )}
          </section>

          {profile.portfolio?.length ? (
            <section>
              <h2 style={{ fontSize: 'var(--text-xl)' }}>Portfolio</h2>
              <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {profile.portfolio.map((item) => (
                  <li key={item.id} className="card" style={{ padding: 'var(--space-4)' }}>
                    <div className="row-between">
                      <div>
                        <strong style={{ fontSize: 'var(--text-sm)' }}>{item.title}</strong>
                        {item.description ? (
                          <p className="text-sm text-muted" style={{ margin: '0.25rem 0 0' }}>
                            {item.description}
                          </p>
                        ) : null}
                      </div>
                      <a
                        className="btn btn-sm btn-secondary"
                        href={item.url}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {item.type} <ArrowUpRightIcon />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="stack">
          <div className="panel">
            <div className="panel-header">
              <h3 className="mono-label" style={{ margin: 0 }}>
                Profile facts
              </h3>
            </div>
            <div className="panel-body">
              <dl className="detail-list">
                <dt>Genres</dt>
                <dd>{(profile.genres || []).join(', ') || '—'}</dd>
                <dt>Languages</dt>
                <dd>{(profile.languages || []).join(', ') || '—'}</dd>
                <dt>Based in</dt>
                <dd>{profile.city || profile.country || '—'}</dd>
                <dt>On Adda since</dt>
                <dd>{formatDate(profile.createdAt)}</dd>
                <dt>Public songs</dt>
                <dd>{submissions.length}</dd>
              </dl>
            </div>
          </div>
          {socials.length > 2 ? (
            <div className="panel">
              <div className="panel-header">
                <h3 className="mono-label" style={{ margin: 0 }}>
                  Elsewhere
                </h3>
              </div>
              <div className="panel-body stack-sm">
                {socials.map(([key, value]) => (
                  <a
                    key={key}
                    href={value}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-sm"
                    style={{ display: 'flex', justifyContent: 'space-between' }}
                  >
                    {SOCIAL_LABELS[key] || key} <ArrowUpRightIcon />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
