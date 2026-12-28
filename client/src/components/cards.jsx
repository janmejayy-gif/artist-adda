import { Link } from 'react-router-dom';
import { Avatar, SongCover, StatusBadge } from './ui.jsx';
import { ArrowUpRightIcon, VerifiedIcon } from './Icons.jsx';
import { formatDate, plural, timeAgo } from '../lib/format.js';

export function ArtistCard({ artist }) {
  return (
    <Link to={`/artists/${artist.id}`} className="artist-card">
      <div className="artist-card-head">
        <Avatar name={artist.stageName} src={artist.avatarUrl} size="md" />
        <div className="flex-1">
          <h3 className="artist-name">{artist.stageName}</h3>
          <span className="artist-sub">
            {[artist.city, artist.languages?.[0]].filter(Boolean).join(' · ') || 'Independent artist'}
          </span>
        </div>
        <ArrowUpRightIcon />
      </div>
      {artist.bio ? <p className="artist-bio">{artist.bio}</p> : null}
      <div className="chip-row">
        {(artist.genres || []).slice(0, 3).map((genre) => (
          <span className="tag" key={genre}>
            {genre}
          </span>
        ))}
      </div>
      <div className="artist-card-foot">
        <span>{plural(artist.submissions ?? 0, 'song')} in the adda</span>
        {typeof artist.traction === 'number' && artist.traction > 0 ? (
          <span>{artist.traction} label signals</span>
        ) : (
          <span>No label signals yet</span>
        )}
      </div>
    </Link>
  );
}

export function LabelCard({ label }) {
  return (
    <div className="label-card">
      <div className="row-between">
        {label.logoUrl ? (
          <img className="label-logo" src={label.logoUrl} alt="" width={44} height={44} loading="lazy" />
        ) : (
          <span className="label-logo" aria-hidden="true">
            {label.labelName?.slice(0, 1) || 'L'}
          </span>
        )}
        {label.verified ? (
          <span className="badge badge-success">
            <VerifiedIcon /> Verified
          </span>
        ) : (
          <span className="badge badge-warning">Awaiting verification</span>
        )}
      </div>
      <div>
        <h3 className="label-name">
          <Link to={`/labels/${label.id}`} style={{ color: 'inherit' }}>
            {label.labelName}
          </Link>
        </h3>
        <span className="artist-sub">
          {[label.labelType, label.location].filter(Boolean).join(' · ')}
        </span>
      </div>
      {label.about ? <p className="artist-bio">{label.about}</p> : null}
      <div className="chip-row">
        {(label.genresOfInterest || []).slice(0, 4).map((genre) => (
          <span className="tag" key={genre}>
            {genre}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SubmissionCard({ submission, href, showArtist = false, right }) {
  const target = href || `/submissions/${submission.id}`;
  return (
    <article className="submission-card">
      <SongCover src={submission.song?.coverUrl || submission.coverUrl} title={submission.title} />
      <div className="flex-1" style={{ minWidth: 0 }}>
        <Link to={target} className="submission-title">
          {submission.title}
        </Link>
        <div className="submission-meta">
          {showArtist && submission.artistStageName ? (
            <span>{submission.artistStageName}</span>
          ) : null}
          <span className={showArtist && submission.artistStageName ? 'dot-sep' : ''}>
            {submission.genre}
          </span>
          <span className="dot-sep">{submission.language}</span>
          <span className="dot-sep">{formatDate(submission.submittedAt, { short: true })}</span>
        </div>
        {submission.pitch ? (
          <p
            className="text-sm text-muted"
            style={{ margin: '0.375rem 0 0', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
          >
            {submission.pitch}
          </p>
        ) : null}
      </div>
      <div className="row row-tight" style={{ justifyContent: 'flex-end' }}>
        {right}
        <StatusBadge status={submission.status} />
      </div>
    </article>
  );
}

export function ReviewRow({ review }) {
  return (
    <li className="submission-card" style={{ gridTemplateColumns: '1fr auto' }}>
      <div>
        <span className="submission-title">{review.title || review.labelName || 'Submission'}</span>
        <div className="submission-meta">
          <span>{review.state}</span>
          <span className="dot-sep">{timeAgo(review.updatedAt)}</span>
          {review.rating ? <span className="dot-sep">{review.rating}/5</span> : null}
        </div>
      </div>
      <Link to={`/submissions/${review.submissionId}`} className="btn btn-sm btn-secondary">
        Open
      </Link>
    </li>
  );
}

export default { ArtistCard, LabelCard, SubmissionCard, ReviewRow };
