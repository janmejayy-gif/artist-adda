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
 * Real-time 3D harmonic particle sphere + flowing acoustic ribbons.
 * Zero external dependencies, DPR-scaled, respects prefers-reduced-motion.
 */
function HarmonicFieldCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = prefersReducedMotion();
    let rafId = 0;
    let width = 0;
    let height = 0;

    // Precompute Fibonacci sphere points for even, sculptural distribution
    const POINT_COUNT = 220;
    const points = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < POINT_COUNT; i += 1) {
      const y = 1 - (i / (POINT_COUNT - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      points.push({
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        phase: i * 0.27,
        isCrimson: i % 5 === 0,
      });
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawRibbon = (t, amp, freq, yOffset, speed, color, lineWidth) => {
      ctx.beginPath();
      const steps = 96;
      for (let i = 0; i <= steps; i += 1) {
        const u = i / steps;
        const x = u * width;
        const env = Math.sin(u * Math.PI);
        const y =
          height * 0.5 +
          yOffset +
          Math.sin(u * freq + t * speed) * amp * env +
          Math.sin(u * freq * 2.1 - t * speed * 1.4) * (amp * 0.34) * env;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    const renderFrame = (timeMs) => {
      const t = timeMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.48;
      const baseRadius = Math.min(width, height) * 0.24;

      // Soft ambient core glow behind the sphere
      const glow = ctx.createRadialGradient(cx, cy, baseRadius * 0.1, cx, cy, baseRadius * 2.1);
      glow.addColorStop(0, 'rgba(227, 38, 54, 0.24)');
      glow.addColorStop(0.42, 'rgba(227, 38, 54, 0.07)');
      glow.addColorStop(1, 'rgba(5, 5, 5, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Flowing harmonic ribbons across the horizon
      drawRibbon(t, 44, 7.5, -10, 0.9, 'rgba(245, 245, 245, 0.09)', 1);
      drawRibbon(t, 64, 6.2, 8, -0.75, 'rgba(240, 82, 94, 0.28)', 1.4);
      drawRibbon(t, 32, 9.8, 0, 1.15, 'rgba(227, 38, 54, 0.52)', 1.7);

      // Rotate and project 3D acoustic sphere points
      const rotY = t * 0.34;
      const rotX = Math.sin(t * 0.22) * 0.24;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = [];
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i];
        // Harmonic surface ripple
        const ripple =
          1 +
          0.11 * Math.sin(p.y * 5 + t * 2.2) +
          0.07 * Math.cos(p.phase + t * 1.8);
        const rx = p.x * ripple;
        const ry = p.y * ripple;
        const rz = p.z * ripple;

        // Rotate Y then X
        const x1 = rx * cosY - rz * sinY;
        const z1 = rx * sinY + rz * cosY;
        const y2 = ry * cosX - z1 * sinX;
        const z2 = ry * sinX + z1 * cosX;

        const perspective = 2.6 / (2.6 - z2 * 0.9);
        const sx = cx + x1 * baseRadius * perspective;
        const sy = cy + y2 * baseRadius * perspective;
        const depth = (z2 + 1) * 0.5; // 0 = back, 1 = front

        projected.push({ sx, sy, depth, isCrimson: p.isCrimson });
      }

      // Draw subtle constellation filaments between nearby foreground nodes
      ctx.lineWidth = 0.7;
      for (let i = 0; i < projected.length; i += 2) {
        const a = projected[i];
        if (a.depth < 0.35) continue;
        for (let j = i + 1; j < projected.length; j += 3) {
          const b = projected[j];
          if (b.depth < 0.35) continue;
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const distSq = dx * dx + dy * dy;
          if (distSq < 1900) {
            const alpha = (1 - distSq / 1900) * Math.min(a.depth, b.depth) * 0.24;
            ctx.strokeStyle =
              a.isCrimson || b.isCrimson
                ? `rgba(240, 82, 94, ${alpha.toFixed(3)})`
                : `rgba(245, 245, 245, ${(alpha * 0.7).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      // Sort back-to-front and draw crisp audio nodes
      projected.sort((a, b) => a.depth - b.depth);
      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        const radius = 0.9 + p.depth * (p.isCrimson ? 2.4 : 1.5);
        const alpha = 0.16 + p.depth * (p.isCrimson ? 0.84 : 0.62);
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = p.isCrimson
          ? `rgba(240, 82, 94, ${alpha.toFixed(3)})`
          : `rgba(245, 245, 245, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Delicate orbital eclipse ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22 + Math.sin(t * 0.25) * 0.05);
      ctx.scale(1, 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius * 1.48, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(240, 82, 94, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      if (!reduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(0);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="intro-canvas" aria-hidden="true" />;
}

/**
 * Cinematic brand intro.
 *
 * Keeps the deep obsidian vignette frame, top chrome, and bottom editorial
 * lockup, powered by a real-time 3D harmonic particle sphere & horizon ribbons.
 */
export function IntroVideo({ onDone }) {
  const [state, setState] = useState('playing');
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    markIntroSeen();
    setState('leaving');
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

  const handleTimeUpdate = (event) => {
    const video = event.currentTarget;
    if (video.duration && Number.isFinite(video.duration)) {
      setProgress(Math.min(1, video.currentTime / video.duration));
    }
  };

  const fallback = () => {
    setFailed(true);
    setProgress(1);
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
      {/* Full-bleed cinema stage */}
      <div className="intro-stage">
        {failed ? (
          <img className="intro-media" src={POSTER_SRC} alt="Artist Adda" />
        ) : (
          <video
            ref={videoRef}
            className="intro-media intro-media-underlay"
            src={VIDEO_SRC}
            poster={POSTER_SRC}
            autoPlay
            muted
            playsInline
            preload="auto"
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => {
              setProgress(1);
              finish();
            }}
            onError={handleVideoError}
            aria-label="Artist Adda — where independent voices find their stage"
          />
        )}

        {/* New 3D Harmonic Sphere & Horizon Ribbons */}
        <div className="intro-visual" aria-hidden="true">
          <div className="intro-bg-wordmark">
            Artist<span>.</span>Adda
          </div>
          <HarmonicFieldCanvas />
          <div className="intro-orbit">
            <span className="intro-orbit-tag">Spatial audio · 3D field</span>
            <span className="intro-orbit-tag">Master ready</span>
          </div>
        </div>

        {/* Vignette layer kept exactly as before */}
        <div className="intro-scrim" aria-hidden="true" />
      </div>

      {/* Top minimal studio chrome */}
      <div className="intro-top">
        <span className="intro-brand" translate="no">
          <span className="intro-dot" aria-hidden="true" />
          Artist<span className="intro-brand-mark">.</span>Adda
        </span>
        <button
          type="button"
          className="intro-skip"
          onClick={fallback}
          data-testid="intro-skip"
        >
          <span>Skip intro</span>
          <span className="intro-keycap" aria-hidden="true">
            Esc
          </span>
        </button>
      </div>

      {/* Bottom editorial lockup + live playback progress */}
      <div className="intro-bar">
        <div className="intro-lockup">
          <span className="intro-kicker">Independent music · Rights first</span>
          <p className="intro-wordmark">
            Where independent voices find their <span className="intro-accent">stage</span>
          </p>
        </div>

        <div className="intro-meta" aria-hidden="true">
          <span className="intro-status">The listening room</span>
          <div className="intro-progress-track">
            <div
              className="intro-progress-fill"
              style={{ transform: `scaleX(${Math.max(0.04, progress)})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default IntroVideo;
