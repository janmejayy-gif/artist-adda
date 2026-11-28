import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';
import { mockApi, sessionFor } from './fixtures.js';
import Layout from '../components/Layout.jsx';

import Landing from '../pages/Landing.jsx';
import Discover from '../pages/Discover.jsx';
import Artists from '../pages/Artists.jsx';
import ArtistDetail from '../pages/ArtistDetail.jsx';
import Labels from '../pages/Labels.jsx';
import LabelDetail from '../pages/LabelDetail.jsx';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';
import HowItWorks from '../pages/HowItWorks.jsx';
import NotFound from '../pages/NotFound.jsx';

function renderPage(element, { route = '/', path = '*' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path={path} element={element} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe('public pages render without crashing', () => {
  it('renders the editorial landing page with live figures and the public tracklist', async () => {
    mockApi();
    renderPage(<Landing />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/independent voices/i);
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/extraordinary/i);

    // Category rail: ARTISTS / MUSIC / LABELS
    const explore = screen.getByRole('navigation', { name: /explore/i });
    expect(explore).toHaveTextContent(/artists/i);
    expect(explore).toHaveTextContent(/music/i);
    expect(explore).toHaveTextContent(/labels/i);

    // The public tracklist is a ruled list of real submissions.
    await waitFor(() => {
      expect(screen.getAllByText('Monsoon Letters').length).toBeGreaterThan(0);
    });
    expect(screen.getByText(/songs artists chose to list publicly/i)).toBeInTheDocument();
    // Real ledger figures, not invented ones.
    expect(screen.getByText(/artists on the adda/i)).toBeInTheDocument();
  });

  it('shows the curated featured artists and marks the placeholder slot honestly', async () => {
    mockApi();
    renderPage(<Landing />);

    await waitFor(() => {
      expect(screen.getByText('Madhur Sharma')).toBeInTheDocument();
    });
    expect(screen.getByText('Singer-Songwriter')).toBeInTheDocument();
    expect(screen.getByText('Janmejay Tiwari')).toBeInTheDocument();
    expect(screen.getByText('Producer & Director')).toBeInTheDocument();

    // The placeholder is visibly labelled rather than presented as a real artist.
    expect(screen.getByText('Next Big Sound')).toBeInTheDocument();
    expect(screen.getAllByText(/open slot/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/no invented numbers/i)).toBeInTheDocument();
  });

  it('renders the discovery catalogue', async () => {
    mockApi();
    renderPage(<Discover />, { route: '/discover' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /public catalogue/i })).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Monsoon Letters')).toBeInTheDocument();
    });
  });

  it('renders the artist directory and an artist profile', async () => {
    mockApi();
    const directory = renderPage(<Artists />, { route: '/artists' });
    await waitFor(() => {
      expect(screen.getByText('Meera Rao')).toBeInTheDocument();
    });
    directory.unmount();

    mockApi();
    renderPage(<ArtistDetail />, { route: '/artists/artist-1', path: '/artists/:id' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /meera rao/i })).toBeInTheDocument();
    });
  });

  it('renders the label directory and a label profile', async () => {
    mockApi();
    const directory = renderPage(<Labels />, { route: '/labels' });
    await waitFor(() => {
      expect(screen.getByText('Third Floor Records')).toBeInTheDocument();
    });
    directory.unmount();

    mockApi();
    renderPage(<LabelDetail />, { route: '/labels/label-1', path: '/labels/:id' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /third floor records/i })).toBeInTheDocument();
    });
  });

  it('renders the auth pages', async () => {
    mockApi();
    const login = renderPage(<Login />, { route: '/login' });
    expect(screen.getByRole('heading', { name: /back to the desk/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
    login.unmount();

    mockApi();
    renderPage(<Register />, { route: '/register?role=label' });
    expect(screen.getByRole('heading', { name: /join the adda/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText(/label name/i)).toBeInTheDocument();
    });
  });

  it('renders the process page and the 404 page', () => {
    mockApi();
    const process = renderPage(<HowItWorks />, { route: '/how-it-works' });
    expect(screen.getByRole('heading', { name: /how a song travels/i })).toBeInTheDocument();
    process.unmount();

    renderPage(<NotFound />, { route: '/nope' });
    expect(screen.getByRole('heading', { name: /never made it to the studio/i })).toBeInTheDocument();
  });

  it('shows an honest empty state when the catalogue is empty', async () => {
    mockApi({
      '/discover/songs': { items: [], pagination: { page: 1, pages: 1, total: 0, hasMore: false } },
    });
    renderPage(<Discover />, { route: '/discover' });
    await waitFor(() => {
      expect(screen.getByText(/nothing matches those filters/i)).toBeInTheDocument();
    });
  });

  it('restores an authenticated session from a stored token', async () => {
    localStorage.setItem('artist-adda.token', 'stored-token');
    mockApi({ '/auth/me': sessionFor('artist') });
    render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Landing />} />
                </Route>
              </Routes>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>,
    );
    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: /account menu/i })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
    expect(screen.getAllByRole('link', { name: /messages/i }).length).toBeGreaterThan(0);
  });
});
