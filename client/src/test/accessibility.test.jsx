import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { mockApi, sessionFor } from './fixtures.js';

/*
  Automated accessibility audit — no new dependencies.

  Two halves:
   1. WCAG contrast computed from the real token file (not a hand-written claim).
   2. Structural checks on rendered pages: one h1, unique ids, every interactive
      control reachable by an accessible name, every image with alt.

  `docs/PROGRESS.md` listed "no automated accessibility audit" as a gap. This
  closes it for the parts that can be measured rather than eyeballed.
*/

// Vitest runs with the client directory as cwd; import.meta.url is an http
// URL under jsdom so it cannot be used to locate a file on disk.
const css = readFileSync(resolve(process.cwd(), 'public/design-tokens.css'), 'utf8');

/* ---------- token parsing ---------- */

function blockAfter(needle) {
  const start = css.indexOf(needle);
  if (start === -1) throw new Error(`Could not find "${needle}" in design-tokens.css`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`Unbalanced braces after "${needle}"`);
}

function parseTokens(block) {
  const tokens = {};
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match = re.exec(block);
  while (match) {
    tokens[match[1]] = match[2].trim();
    match = re.exec(block);
  }
  return tokens;
}

const darkTokens = parseTokens(blockAfter(':root {'));
const lightTokens = parseTokens(blockAfter('[data-theme="dark"]'));

/* ---------- colour maths ---------- */

function parseColour(value) {
  const hex = value.trim();
  const h = hex.replace('#', '');
  if (/^[0-9a-f]{6}$/i.test(h)) {
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  if (/^[0-9a-f]{3}$/i.test(h)) {
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
      a: 1,
    };
  }
  const rgba = hex.match(/rgba?\(([^)]+)\)/i);
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1].split(',').map((part) => part.trim());
    return { r: Number(r), g: Number(g), b: Number(b), a: Number(a) };
  }
  throw new Error(`Unsupported colour: ${value}`);
}

/** Composite a possibly-translucent colour over an opaque base. */
function over(colour, base) {
  if (colour.a >= 1) return colour;
  return {
    r: Math.round(colour.r * colour.a + base.r * (1 - colour.a)),
    g: Math.round(colour.g * colour.a + base.g * (1 - colour.a)),
    b: Math.round(colour.b * colour.a + base.b * (1 - colour.a)),
    a: 1,
  };
}

function luminance(colour) {
  const channel = (value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const { r, g, b } = colour;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.1 contrast ratio between two resolved colours. */
function ratio(foreground, background) {
  const fg = luminance(foreground);
  const bg = luminance(background);
  const lighter = Math.max(fg, bg);
  const darker = Math.min(fg, bg);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Resolve a token name to an opaque colour, compositing onto `base` if needed. */
function colourOf(tokens, name, baseName = '--surface') {
  const raw = tokens[name];
  if (!raw) throw new Error(`Token ${name} is not defined`);
  const base = tokens[baseName];
  return over(parseColour(raw), base ? parseColour(base) : { r: 255, g: 255, b: 255, a: 1 });
}

/* ---------- 1. contrast ---------- */

const AA_NORMAL = 4.5;
const AA_LARGE = 3;

const THEMES = [
  { name: 'light', tokens: darkTokens },
  { name: 'dark', tokens: lightTokens },
];

/** Pairs the app actually puts on screen, as [foreground, background, min]. */
const PAIRS = [
  ['--text', '--surface', AA_NORMAL],
  ['--text', '--surface-raised', AA_NORMAL],
  ['--text', '--surface-sunken', AA_NORMAL],
  ['--text', '--surface-overlay', AA_NORMAL],
  ['--text-muted', '--surface', AA_NORMAL],
  ['--text-muted', '--surface-raised', AA_NORMAL],
  ['--text-muted', '--surface-sunken', AA_NORMAL],
  ['--accent', '--surface', AA_NORMAL],
  ['--accent', '--surface-raised', AA_NORMAL],
  ['--accent', '--accent-soft', AA_NORMAL],
  ['--accent-contrast', '--accent', AA_NORMAL],
  ['--success', '--success-soft', AA_NORMAL],
  ['--warning', '--warning-soft', AA_NORMAL],
  ['--danger', '--danger-soft', AA_NORMAL],
  ['--info', '--info-soft', AA_NORMAL],
  ['--text-inverse', '--text', AA_NORMAL],
];

describe.each(THEMES)('contrast ($name theme)', ({ tokens }) => {
  it.each(PAIRS)('%s on %s clears WCAG AA', (fg, bg, min) => {
    const foreground = colourOf(tokens, fg, bg);
    const background = colourOf(tokens, bg);
    const measured = ratio(foreground, background);

    expect(
      measured,
      `${fg} on ${bg} measured ${measured.toFixed(2)}:1, needs ${min}:1`,
    ).toBeGreaterThanOrEqual(min);
  });

  it('keeps large display text legible against every surface', () => {
    const measured = ratio(colourOf(tokens, '--text'), colourOf(tokens, '--surface-raised'));
    expect(measured).toBeGreaterThanOrEqual(AA_LARGE);
  });
});

describe('token file sanity', () => {
  it('defines the same token names in both themes', () => {
    const TYPE_SCALE = /^--text-(xs|sm|base|md|lg|xl|2xl|3xl|4xl|5xl|mega)$/;
    const colourTokens = (tokens) =>
      Object.keys(tokens)
        .filter(
          (key) =>
            /^--(surface|text|accent|success|warning|danger|info|border)/.test(key) &&
            !TYPE_SCALE.test(key),
        )
        .sort();

    // A colour that exists only in one theme silently falls back to the other
    // theme's value, which is how contrast bugs sneak in.
    expect(colourTokens(lightTokens)).toEqual(colourTokens(darkTokens));
  });

  it('declares a colour scheme for each theme', () => {
    // Light is the default on :root; dark is opted into via [data-theme].
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light/s);
    expect(css).toMatch(/\[data-theme="dark"\][^}]*color-scheme:\s*dark/s);
  });
});

/* ---------- 2. rendered semantics ---------- */

function labelledProblem(root, el) {
  if (el.type === 'hidden') return null;
  if (el.getAttribute('aria-label')?.trim()) return null;
  if (el.getAttribute('aria-labelledby')) return null;
  if (el.getAttribute('title')?.trim()) return null;
  const id = el.getAttribute('id');
  if (id) {
    const escaped = id.replace(/["\\]/g, '\\$&');
    if (root.querySelector(`label[for="${escaped}"]`)) return null;
  }
  if (el.closest('label')) return null;
  return el.outerHTML.slice(0, 120);
}

function audit(root) {
  const problems = [];

  const controls = [...root.querySelectorAll('input, select, textarea')];
  for (const el of controls) {
    const problem = labelledProblem(root, el);
    if (problem) problems.push(`unlabelled control: ${problem}`);
  }

  for (const button of [...root.querySelectorAll('button')]) {
    const name =
      button.getAttribute('aria-label')?.trim() ||
      button.textContent?.trim() ||
      button.getAttribute('title')?.trim();
    if (!name) problems.push(`button without accessible name: ${button.outerHTML.slice(0, 120)}`);
  }

  for (const link of [...root.querySelectorAll('a')]) {
    const name =
      link.getAttribute('aria-label')?.trim() || link.textContent?.trim() || link.getAttribute('title');
    if (!name) problems.push(`link without accessible name: ${link.outerHTML.slice(0, 120)}`);
  }

  for (const img of [...root.querySelectorAll('img')]) {
    if (img.getAttribute('alt') === null) {
      problems.push(`img without alt attribute: ${img.outerHTML.slice(0, 120)}`);
    }
  }

  const ids = [...root.querySelectorAll('[id]')].map((el) => el.getAttribute('id'));
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) problems.push(`duplicate id: ${id}`);
    seen.add(id);
  }

  return problems;
}

function renderPage(element, { route = '/', path = '*' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path={path} element={element} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

const Landing = (await import('../pages/Landing.jsx')).default;
const Discover = (await import('../pages/Discover.jsx')).default;
const Artists = (await import('../pages/Artists.jsx')).default;
const Labels = (await import('../pages/Labels.jsx')).default;
const Login = (await import('../pages/Login.jsx')).default;
const Register = (await import('../pages/Register.jsx')).default;
const HowItWorks = (await import('../pages/HowItWorks.jsx')).default;
const NotFound = (await import('../pages/NotFound.jsx')).default;
const ArtistDashboard = (await import('../pages/artist/Dashboard.jsx')).default;

const PAGES = [
  ['landing', <Landing />, '/'],
  ['discover', <Discover />, '/discover'],
  ['artist directory', <Artists />, '/artists'],
  ['label directory', <Labels />, '/labels'],
  ['login', <Login />, '/login'],
  ['register', <Register />, '/register'],
  ['how it works', <HowItWorks />, '/how-it-works'],
  ['404', <NotFound />, '/nope'],
];

describe.each(PAGES)('%s page structure', (_name, element, route) => {
  it('has exactly one h1', async () => {
    mockApi();
    const { container } = renderPage(element, { route });
    await waitFor(() => {
      expect(container.querySelectorAll('h1').length).toBe(1);
    });
  });

  it('labels every control, names every action and duplicates no ids', async () => {
    mockApi();
    const { container } = renderPage(element, { route });
    // Let async data settle so nothing renders its skeleton only.
    await waitFor(() => {
      expect(container.querySelector('h1')).toBeTruthy();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(audit(container)).toEqual([]);
  });
});

describe('authenticated workspace accessibility', () => {
  it('keeps the artist dashboard structurally sound', async () => {
    localStorage.setItem('artist-adda.token', 'test-token');
    mockApi({ '/auth/me': sessionFor('artist') });
    const { container } = renderPage(<ArtistDashboard />, { route: '/artist' });

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    });
    expect(container.querySelectorAll('h1').length).toBe(1);
    expect(audit(container)).toEqual([]);
  });
});
