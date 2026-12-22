import { useState } from 'react';
import { CheckIcon, LockIcon, PauseIcon, PlayIcon, VerifiedIcon } from './Icons.jsx';
import { formatDuration, plural } from '../lib/format.js';

const WAVEFORM_BARS = [
  28, 44, 62, 38, 74, 88, 52, 66, 94, 78, 46, 58, 84, 70, 42, 64,
  90, 56, 48, 76, 68, 36, 54, 82, 60, 44, 72, 50, 34, 62, 46, 30,
];

/**
 * Interactive product preview of the Artist Adda listening room.
 * Renders the latest public submission when available, or a clearly marked
 * static sample preview so no track data or statistics are ever fabricated.
 */
export function ListeningRoomPreview({ submission, openSubmissions = 0 }) {
  const [playing, setPlaying] = useState(false);

  const isReal = Boolean(submission);
  const title = isReal ? submission.title : 'Sample master recording';
  const artistName = isReal ? submission.artist?.stageName || 'Independent' : 'Sample preview';
  const genre = isReal ? submission.genre : 'Indie Folk';
  const language = isReal ? submission.language : 'Hindi';
  const totalSec = isReal && submission.song?.durationSec ? submission.song.durationSec : 222;
  const elapsedSec = playing ? Math.round(totalSec * 0.38) : 0;

  return (
    <div className="hero-frame listening-room" aria-label="Listening room preview">
      <div className="listening-room-head">
        <div className="listening-room-meta">
          <span className="listening-room-title">The listening room</span>
          <span className="listening-room-tag">
            {isReal ? 'Live submission' : 'Sample preview'}
          </span>
        </div>
        <span className="listening-room-rights">
          <LockIcon size={13} />
          <span>Rights retained</span>
        </span>
      </div>

      <div className="listening-room-body">
        <div className="listening-room-player">
          <div className="listening-room-track-row">
            <button
              type="button"
              className="listening-room-play"
              onClick={() => setPlaying((prev) => !prev)}
              aria-label={playing ? `Pause preview of ${title}` : `Play preview of ${title}`}
              aria-pressed={playing}
            >
              {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            </button>
            <div className="listening-room-track-info">
              <div className="listening-room-track-name">{title}</div>
              <div className="listening-room-track-sub">
                <span>{artistName}</span>
                <span>·</span>
                <span>{genre}</span>
                <span>·</span>
                <span>{language}</span>
              </div>
            </div>
            <span className="listening-room-time">
              {formatDuration(elapsedSec)} / {formatDuration(totalSec)}
            </span>
          </div>

          <div className="listening-room-bars" aria-hidden="true">
            {WAVEFORM_BARS.map((height, idx) => {
              const played = playing && idx < Math.round(WAVEFORM_BARS.length * 0.38);
              return (
                <span
                  key={idx}
                  className={`listening-room-bar ${played ? 'is-played' : ''}`}
                  style={{ height: `${height}%` }}
                />
              );
            })}
          </div>
        </div>

        <div className="listening-room-trail" aria-label="Submission protections">
          <div className="listening-room-step">
            <span className="listening-room-step-icon" aria-hidden="true">
              <CheckIcon size={14} />
            </span>
            <div>
              <div className="listening-room-step-title">Originality declaration signed</div>
              <div className="listening-room-step-note">Ownership stays in your name</div>
            </div>
          </div>
          <div className="listening-room-step">
            <span className="listening-room-step-icon" aria-hidden="true">
              <VerifiedIcon size={14} />
            </span>
            <div>
              <div className="listening-room-step-title">Verified labels only</div>
              <div className="listening-room-step-note">Audio locked to staff checked accounts</div>
            </div>
          </div>
          <div className="listening-room-step">
            <span className="listening-room-step-icon" aria-hidden="true">
              <LockIcon size={14} />
            </span>
            <div>
              <div className="listening-room-step-title">Versioned licence terms</div>
              <div className="listening-room-step-note">Counter offers logged term by term</div>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-frame-caption">
        <span>Private audio stream</span>
        <span>{plural(openSubmissions, 'submission')} open for review</span>
      </div>
    </div>
  );
}

export default ListeningRoomPreview;
