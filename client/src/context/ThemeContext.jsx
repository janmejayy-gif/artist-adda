import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'artist-adda.theme';
const THEMES = ['light', 'dark'];
const DARK_QUERY = '(prefers-color-scheme: dark)';

const ThemeContext = createContext(null);

export const getStoredTheme = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return THEMES.includes(stored) ? stored : null;
  } catch {
    return null;
  }
};

export const getSystemTheme = () => {
  try {
    return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

export const resolveTheme = () => getStoredTheme() || getSystemTheme();

/** Apply a theme to <html> so every token and color-scheme swaps at once. */
function applyTheme(theme) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  // Keep the browser chrome (address bar / PWA bar) in step with the page.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#080808' : '#f8f8f6');
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => resolveTheme());
  // Until the visitor picks explicitly, follow the OS setting as it changes.
  const [followsSystem, setFollowsSystem] = useState(() => !getStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!followsSystem) return undefined;
    const media = window.matchMedia?.(DARK_QUERY);
    if (!media?.addEventListener) return undefined;
    const onChange = (event) => setThemeState(event.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [followsSystem]);

  const setTheme = useCallback((next) => {
    if (!THEMES.includes(next)) return;
    setFollowsSystem(false);
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable — the choice holds for this session only */
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({ theme, isDark: theme === 'dark', setTheme, toggleTheme, followsSystem }),
    [theme, setTheme, toggleTheme, followsSystem],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>');
  return context;
}

export default ThemeContext;
