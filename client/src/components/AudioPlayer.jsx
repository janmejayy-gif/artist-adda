import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { formatClock } from '../lib/format.js';
import { LockIcon, PauseIcon, PlayIcon } from './Icons.jsx';

/**
 * Streams audio through the authenticated media endpoint. The blob URL is
 * created on first play and revoked on unmount, so a signed-out visitor never
 * holds a playable URL.
 */
export function AudioPlayer({ songId, kind = 'demo', title, lockedReason, autoLoad = false }) {
  const audioRef = useRef(null);
  const objectUrlRef = useRef(null);
  const [state, setState] = useState({
    status: 'idle', // idle | loading | ready | error
    playing: false,
    current: 0,
    duration: 0,
    error: null,
  });

  const versionLabel = kind === 'final' ? 'Final master' : 'Demo';

  const cleanup = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const load = useCallback(async () => {
    if (state.status === 'ready' || state.status === 'loading') return audioRef.current;
    setState((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const url = await api.audioBlob(songId, kind);
      cleanup();
      objectUrlRef.current = url;
      const audio = new Audio(url);
      audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', () => {
        setState((prev) => ({ ...prev, status: 'ready', duration: audio.duration || 0 }));
      });
      audio.addEventListener('timeupdate', () => {
        setState((prev) => ({ ...prev, current: audio.currentTime }));
      });
      audio.addEventListener('ended', () => {
        setState((prev) => ({ ...prev, playing: false, current: 0 }));
      });
      audio.addEventListener('error', () => {
        setState((prev) => ({
          ...prev,
          status: 'error',
          error: 'This audio file could not be loaded.',
          playing: false,
        }));
      });
      audioRef.current = audio;
      setState((prev) => ({ ...prev, status: 'ready' }));
      return audio;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: 'error',
        error: error?.message || 'Audio is unavailable.',
        playing: false,
      }));
      return null;
    }
  }, [kind, songId, state.status, cleanup]);

  useEffect(() => {
    if (autoLoad) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = async () => {
    const audio = await load();
    if (!audio) return;
    if (audio.paused) {
      await audio.play().catch(() => {
        setState((prev) => ({ ...prev, error: 'Playback was blocked by the browser.', playing: false }));
      });
      setState((prev) => ({ ...prev, playing: true }));
    } else {
      audio.pause();
      setState((prev) => ({ ...prev, playing: false }));
    }
  };

  const seek = (event) => {
    const audio = audioRef.current;
    if (!audio) return;
    const value = Number(event.target.value);
    audio.currentTime = value;
    setState((prev) => ({ ...prev, current: value }));
  };

  if (lockedReason) {
    return (
      <div className="player-locked">
        <LockIcon />
        <span>{lockedReason}</span>
      </div>
    );
  }

  const duration = state.duration || 0;

  return (
    <div className="player">
      <button
        type="button"
        className="player-play"
        onClick={toggle}
        aria-label={state.playing ? `Pause ${title || 'track'}` : `Play ${title || 'track'}`}
        disabled={state.status === 'loading'}
      >
        {state.status === 'loading' ? (
          <span className="spinner" />
        ) : state.playing ? (
          <PauseIcon size={16} />
        ) : (
          <PlayIcon size={16} />
        )}
      </button>
      <div className="player-body">
        <div className="player-topline">
          <span className="player-version">{versionLabel}</span>
          <span className="truncate">{title}</span>
        </div>
        <input
          type="range"
          className="player-range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(state.current, duration || 0)}
          onChange={seek}
          aria-label="Seek"
          disabled={!duration}
        />
        <div className="player-times">
          <span>{formatClock(state.current)}</span>
          <span>{duration ? formatClock(duration) : '—:—'}</span>
        </div>
        {state.error ? (
          <span className="field-error" role="alert">
            {state.error}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default AudioPlayer;
