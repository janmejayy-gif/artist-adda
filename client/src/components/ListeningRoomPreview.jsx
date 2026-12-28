import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api/client.js';
import { CheckIcon, LockIcon, PauseIcon, PlayIcon, VerifiedIcon } from './Icons.jsx';
import { STUDIO_EASE } from './RevealSection.jsx';
import { formatDuration, plural } from '../lib/format.js';

const WAVEFORM_BARS = [
  28, 44, 62, 38, 74, 88, 52, 66, 94, 78, 46, 58, 84, 70, 42, 64,
  90, 56, 48, 76, 68, 36, 54, 82, 60, 44, 72, 50, 34, 62, 46, 30,
];

function extractSongId(submission) {
  if (submission?.songId) return submission.songId;
  const match = submission?.coverUrl?.match(/\/api\/media\/song\/([^/]+)\//);
  return match ? match[1] : null;
}

/**
 * Interactive product preview of the Artist Adda listening room.
 * Streams real audio via the authenticated media endpoint when authorized
 * (owning artist, verified label, or admin), or explains why audio is locked.
 */
export function ListeningRoomPreview({ submission, openSubmissions = 0 }) {
  const audioRef = useRef(null);
  const objectUrlRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const isReal = Boolean(submission);
  const songId = extractSongId(submission);
  const audioKind = submission?.hasFinal ? 'final' : 'demo';
  const title = isReal ? submission.title : 'Sample master recording';
  const artistName = isReal ? submission.artist?.stageName || 'Independent' : 'Sample preview';
  const genre = isReal ? submission.genre : 'Indie Folk';
  const language = isReal ? submission.language : 'Hindi';
  const totalSec = durationSec || (isReal && submission.song?.durationSec ? submission.song.durationSec : 222);

  const cleanup = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => cleanup, [cleanup, songId]);

  const handleToggle = async () => {
    if (!isReal || !songId) {
      setPlaying((prev) => !prev);
      return;
    }

    if (audioRef.current) {
      if (audioRef.current.paused) {
        await audioRef.current.play().catch(() => {
          setErrorMsg('Playback was blocked by the browser.');
          setPlaying(false);
        });
        setPlaying(true);
      } else {
        audioRef.current.pause();
        setPlaying(false);
      }
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const url = await api.audioBlob(songId, audioKind);
      cleanup();
      objectUrlRef.current = url;
      const audio = new Audio(url);
      audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', () => {
        if (audio.duration) setDurationSec(Math.round(audio.duration));
      });
      audio.addEventListener('timeupdate', () => {
        setCurrentSec(Math.floor(audio.currentTime || 0));
      });
      audio.addEventListener('ended', () => {
        setPlaying(false);
        setCurrentSec(0);
      });
      audio.addEventListener('error', () => {
        setErrorMsg('Could not decode this audio file.');
        setPlaying(false);
      });
      audioRef.current = audio;
      await audio.play();
      setPlaying(true);
    } catch (err) {
      const status = err?.status;
      if (status === 401) {
        setErrorMsg('Sign in as the artist or a verified label to stream private audio.');
      } else if (status === 403) {
        setErrorMsg(err.message || 'Audio is locked to verified labels and the owning artist.');
      } else {
        setErrorMsg(err?.message || 'Audio stream unavailable.');
      }
      setPlaying(false);
    } finally {
      setLoading(false);
    }
  };

  const progressRatio = totalSec > 0 ? Math.min(1, currentSec / totalSec) : 0;
  const activeBars = playing
    ? Math.max(1, Math.round(WAVEFORM_BARS.length * (progressRatio || 0.08)))
    : Math.round(WAVEFORM_BARS.length * progressRatio);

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
            <motion.button
              type="button"
              className="listening-room-play"
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.15, ease: STUDIO_EASE }}
              onClick={handleToggle}
              disabled={loading}
              aria-label={playing ? `Pause preview of ${title}` : `Play preview of ${title}`}
              aria-pressed={playing}
            >
              {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            </motion.button>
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
              {formatDuration(currentSec)} / {formatDuration(totalSec)}
            </span>
          </div>

          {errorMsg ? (
            <div className="caption-4" style={{ color: 'var(--crimson, var(--accent))' }} role="status">
              {errorMsg}{' '}
              <Link to="/login" style={{ textDecoration: 'underline', color: 'inherit' }}>
                Sign in
              </Link>
            </div>
          ) : null}

          <div className="listening-room-bars" aria-hidden="true">
            {WAVEFORM_BARS.map((height, idx) => {
              const played = idx < activeBars;
              return (
                <motion.span
                  key={idx}
                  className={`listening-room-bar ${played ? 'is-played' : ''}`}
                  style={{ height: `${height}%`, transformOrigin: 'bottom' }}
                  animate={
                    playing
                      ? {
                          scaleY: [1, 0.72 + ((idx % 4) * 0.12), 1],
                        }
                      : { scaleY: 1 }
                  }
                  transition={
                    playing
                      ? {
                          duration: 0.9 + (idx % 5) * 0.12,
                          repeat: Infinity,
                          ease: STUDIO_EASE,
                        }
                      : { duration: 0.25, ease: STUDIO_EASE }
                  }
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
