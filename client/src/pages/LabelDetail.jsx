import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Avatar, ErrorState, Loading } from '../components/ui.jsx';
import { ArrowUpRightIcon, VerifiedIcon } from '../components/Icons.jsx';
import { formatDate } from '../lib/format.js';

export default function LabelDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/labels/${id}`)
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} />
        <Link to="/labels" className="btn btn-secondary mt-4">
          Back to labels
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container section">
        <Loading rows={2} label="Loading label" />
      </div>
    );
  }

  const { profile, activities } = data;

  return (
    <div className="container section">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'center' }}>
          <Avatar name={profile.labelName} src={profile.logoUrl} size="lg" square brand />
          <div>
            <h1 style={{ marginBottom: '0.25rem' }}>{profile.labelName}</h1>
            <span className="artist-sub">
              {[profile.labelType, profile.location].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
        <div className="row">
          {profile.verified ? (
            <span className="badge badge-success">
              <VerifiedIcon /> Verified by the platform
            </span>
          ) : null}
          {profile.website ? (
            <a className="btn btn-sm btn-secondary" href={profile.website} target="_blank" rel="noreferrer noopener">
              Website <ArrowUpRightIcon />
            </a>
          ) : null}
        </div>
      </div>

      <div className="split mt-8">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>About the label</h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
            {profile.about || 'This label has not published a description yet.'}
          </p>
          <div className="mt-6">
            <span className="mono-label">Looking for</span>
            <div className="chip-row mt-2">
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
              {!profile.genresOfInterest?.length && !profile.languagesOfInterest?.length ? (
                <span className="text-sm text-muted">No stated preferences yet.</span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-header">
            <h3 className="mono-label" style={{ margin: 0 }}>
              Facts
            </h3>
          </div>
          <div className="panel-body">
            <dl className="detail-list">
              <dt>Type</dt>
              <dd>{profile.labelType}</dd>
              <dt>Based in</dt>
              <dd>{profile.location || '—'}</dd>
              <dt>Founded</dt>
              <dd>{profile.foundedYear || '—'}</dd>
              <dt>Verified</dt>
              <dd>{profile.verifiedAt ? formatDate(profile.verifiedAt) : 'In review'}</dd>
              <dt>Artists in genres</dt>
              <dd>{activities.artistsInGenres}</dd>
            </dl>
            {profile.verified ? (
              <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                Verified labels can stream submissions and send proposals. Verification is re-checked if a
                label changes its identity details.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
