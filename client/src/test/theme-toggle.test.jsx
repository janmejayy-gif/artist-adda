import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider, useTheme, resolveTheme } from '../context/ThemeContext.jsx';
import { ThemeToggle } from '../components/ThemeToggle.jsx';

const STORAGE_KEY = 'artist-adda.theme';

/** Render the toggle with a button that jumps between two "routes". */
function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

function ThemeProbe() {
  const { theme, isDark } = useTheme();
  return <output data-testid="probe">{`${theme}:${isDark}`}</output>;
}

function setSystemPreference(dark) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: query.includes('dark') ? dark : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('theme resolution', () => {
  it('defaults to light when nothing is stored and the OS has no preference', () => {
    setSystemPreference(false);
    expect(resolveTheme()).toBe('light');
  });

  it('follows the OS dark preference on a first visit', () => {
    setSystemPreference(true);
    expect(resolveTheme()).toBe('dark');
  });

  it('prefers an explicit stored choice over the OS', () => {
    setSystemPreference(true);
    localStorage.setItem(STORAGE_KEY, 'light');
    expect(resolveTheme()).toBe('light');
  });

  it('ignores a corrupted stored value', () => {
    setSystemPreference(false);
    localStorage.setItem(STORAGE_KEY, 'chartreuse');
    expect(resolveTheme()).toBe('light');
  });
});

describe('light to dark and back', () => {
  it('switches from light to dark in one click, no reload', async () => {
    setSystemPreference(false);
    renderToggle();

    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('aria-label', 'Switch to dark mode');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
    // The control now offers the way back out of dark mode.
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute(
      'aria-label',
      'Switch to light mode',
    );
  });

  it('switches from dark back to light — the direction that was previously missing', async () => {
    setSystemPreference(false);
    localStorage.setItem(STORAGE_KEY, 'dark');
    renderToggle();

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('aria-label', 'Switch to light mode');

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light');
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-label', 'Switch to dark mode');
  });

  it('reports aria-pressed so the state is exposed, not just the icon', async () => {
    setSystemPreference(false);
    renderToggle();

    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByTestId('theme-toggle'));
    await waitFor(() => {
      expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-pressed', 'true');
    });
  });

  it('updates the browser theme-color meta as the theme changes', async () => {
    setSystemPreference(false);
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', '#f8f8f6');
    document.head.appendChild(meta);

    renderToggle();
    fireEvent.click(screen.getByTestId('theme-toggle'));

    await waitFor(() => {
      expect(meta.getAttribute('content')).toBe('#080808');
    });
    meta.remove();
  });
});

describe('persistence', () => {
  it('keeps the chosen theme after a remount (a page refresh in the browser)', async () => {
    setSystemPreference(false);
    const first = renderToggle();
    fireEvent.click(screen.getByTestId('theme-toggle'));
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
    first.unmount();

    document.documentElement.removeAttribute('data-theme');
    renderToggle();

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
  });

  it('keeps the theme across navigation between routes', async () => {
    setSystemPreference(false);
    const { rerender } = render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByTestId('theme-toggle'));
    await waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
    });

    // Navigating mounts a fresh subtree; the theme must survive it.
    rerender(
      <MemoryRouter initialEntries={['/discover']}>
        <ThemeProvider>
          <Routes>
            <Route path="/discover" element={<ThemeToggle />} />
          </Routes>
        </ThemeProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-label', 'Switch to light mode');
  });

  it('does not write to storage until the visitor chooses, so the OS still leads', async () => {
    setSystemPreference(true);
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe')).toHaveTextContent('dark:true');
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
