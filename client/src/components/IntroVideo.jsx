import { useCallback, useEffect, useRef, useState } from 'react';

const SESSION_KEY = 'artist-adda.intro.seen';
const VIDEO_SRC = '/videos/artist-adda-intro.mp4';
const POSTER_SRC = '/videos/artist-adda-intro-poster.jpg';
// Hard ceiling so a stalled or unsupported video can never trap the visitor.
const MAX_INTRO_MS = 14_000;

export const hasSeenIntro = () => {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
};

export const markIntroSeen = () => {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    /* private mode — the intro simply shows again next visit */
  }
};

export const resetIntro = () => {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
};

const prefersReducedMotion = () => {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
};

/**
 * Cinematic brand intro.
 *
 * Plays a real MP4 once per browser session. It is silent (the file has no
 * audio track), reduced motion skips it entirely, and any failure — autoplay
 * blocked, codec unsupported, network error — dismisses it rather than leaving
 * a blank screen. A visible Skip control is always present.
 */
export function IntroVideo({ onDone }) {
  const [state, setState] = useState('playing');
  const [failed, setFailed] = useState(false);
  const videoRef = useRef(null);
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    markIntroSeen();
    setState('leaving');
    // Let the fade-out finish before unmounting.
    window.setTimeout(onDone, prefersReducedMotion() ? 0 : 420);
  }, [onDone]);

  useEffect(() => {
    const safety = window.setTimeout(finish, MAX_INTRO_MS);
    return () => window.clearTimeout(safety);
  }, [finish]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') finish();
    };
    document.addEventListener('keydown', onKey);
    const { body } = document;
    const previous = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      body.style.overflow = previous;
    };
  }, [finish]);

  const fallback = () => {
    setFailed(true);
    // A poster still communicates the brand; do not block the site behind it.
    window.setTimeout(finish, prefersReducedMotion() ? 0 : 1400);
  };

  const handleVideoError = () => {
    setFailed(true);
    finish();
  };

  return (
    <div
      className={`intro ${state === 'leaving' ? 'intro-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Artist Adda introduction"
      data-testid="intro"
    >
      <div className="intro-stage">
        {failed ? (
          <img className="intro-media" src={POSTER_SRC} alt="Artist Adda" />
        ) : (
          <video
            ref={videoRef}
            className="intro-media"
            src={VIDEO_SRC}
            poster={POSTER_SRC}
            autoPlay
            muted
            playsInline
            preload="auto"
            onEnded={finish}
            onError={handleVideoError}
            aria-label="Artist Adda — where independent voices find their stage"
          />
        )}
      </div>

      <div className="intro-bar">
        <span className="intro-wordmark">Artist Adda</span>
        <button
          type="button"
          className="intro-skip"
          onClick={fallback}
          data-testid="intro-skip"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
}

export default IntroVideo;
