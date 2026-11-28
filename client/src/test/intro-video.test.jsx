import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import IntroVideo, {
  hasSeenIntro,
  markIntroSeen,
  resetIntro,
} from '../components/IntroVideo.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { mockApi } from './fixtures.js';
import App from '../App.jsx';

const SESSION_KEY = 'artist-adda.intro.seen';

function setReducedMotion(reduced) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: query.includes('reduce') ? reduced : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

function renderIntro(onDone = vi.fn()) {
  render(<IntroVideo onDone={onDone} />);
  return onDone;
}

/** Render the real app shell so the intro gate is exercised in place. */
function renderApp(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  mockApi();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('intro video asset', () => {
  it('renders a real video element pointing at the rendered MP4, with a poster', () => {
    renderIntro();
    const video = document.querySelector('video');
    expect(video).not.toBeNull();
    expect(video.getAttribute('src')).toBe('/videos/artist-adda-intro.mp4');
    expect(video.getAttribute('poster')).toBe('/videos/artist-adda-intro-poster.jpg');
  });

  it('is muted and inline so it is allowed to autoplay without audio', () => {
    renderIntro();
    const video = document.querySelector('video');
    expect(video.muted).toBe(true);
    expect(video.hasAttribute('playsinline')).toBe(true);
    expect(video.autoplay).toBe(true);
  });

  it('exposes the intro as a labelled modal dialog', () => {
    renderIntro();
    const dialog = screen.getByTestId('intro');
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName(/artist adda introduction/i);
  });
});

describe('skipping', () => {
  it('offers a visible Skip intro control', () => {
    renderIntro();
    expect(screen.getByTestId('intro-skip')).toHaveTextContent(/skip intro/i);
  });

  it('dismisses on skip and records that the intro was seen', async () => {
    vi.useFakeTimers();
    const onDone = renderIntro();

    fireEvent.click(screen.getByTestId('intro-skip'));
    vi.advanceTimersByTime(2000);

    expect(onDone).toHaveBeenCalled();
    expect(hasSeenIntro()).toBe(true);
  });

  it('dismisses on Escape', () => {
    vi.useFakeTimers();
    const onDone = renderIntro();
    fireEvent.keyDown(document, { key: 'Escape' });
    vi.advanceTimersByTime(2000);
    expect(onDone).toHaveBeenCalled();
  });

  it('dismisses itself when the video ends', () => {
    vi.useFakeTimers();
    const onDone = renderIntro();
    const video = document.querySelector('video');
    fireEvent(video, new Event('ended'));
    vi.advanceTimersByTime(2000);
    expect(onDone).toHaveBeenCalled();
    expect(hasSeenIntro()).toBe(true);
  });
});

describe('graceful degradation', () => {
  it('falls back to the poster image when the video fails to load', async () => {
    const onDone = renderIntro();
    const video = document.querySelector('video');
    fireEvent(video, new Event('error'));

    await waitFor(() => {
      expect(document.querySelector('img')).not.toBeNull();
    });
    expect(document.querySelector('video')).toBeNull();
    // Dismissal happens after the fade-out; the point is that it happens.
    await waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 3000 });
  });

  it('never blocks the site forever if playback stalls', () => {
    vi.useFakeTimers();
    const onDone = renderIntro();
    vi.advanceTimersByTime(15_000);
    expect(onDone).toHaveBeenCalled();
  });
});

describe('session scope and replay', () => {
  it('tracks the seen flag in sessionStorage, not localStorage', () => {
    markIntroSeen();
    expect(sessionStorage.getItem(SESSION_KEY)).toBe('1');
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('can be replayed by clearing the flag', () => {
    markIntroSeen();
    expect(hasSeenIntro()).toBe(true);
    resetIntro();
    expect(hasSeenIntro()).toBe(false);
  });
});

describe('intro gate in the running app', () => {
  it('shows the intro on the landing page for a fresh session', async () => {
    setReducedMotion(false);
    renderApp('/');
    expect(await screen.findByTestId('intro')).toBeInTheDocument();
  });

  it('does not show it again once the session has seen it', async () => {
    setReducedMotion(false);
    sessionStorage.setItem(SESSION_KEY, '1');
    renderApp('/');
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    });
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  });

  it('skips the intro entirely when the visitor asked for reduced motion', async () => {
    setReducedMotion(true);
    renderApp('/');
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    });
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  });

  it('does not interrupt deep links — only the landing page introduces itself', async () => {
    setReducedMotion(false);
    renderApp('/discover');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /public catalogue/i })).toBeInTheDocument();
    });
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  });
});
