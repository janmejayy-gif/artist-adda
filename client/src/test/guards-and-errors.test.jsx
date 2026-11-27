import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { apiFailure, mockApi, sessionFor } from './fixtures.js';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import Discover from '../pages/Discover.jsx';
import Login from '../pages/Login.jsx';

function renderRoutes(initialEntry) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>login screen</div>} />
            <Route path="/artist" element={<div>artist dashboard</div>} />
            <Route path="/label" element={<div>label dashboard</div>} />
            <Route path="/admin" element={<div>admin dashboard</div>} />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute roles={['admin']}>
                  <div>admin users table</div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/artist/songs"
              element={
                <ProtectedRoute roles={['artist']}>
                  <div>artist songs</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe('protected routes', () => {
  it('sends a signed-out visitor to the login screen', async () => {
    mockApi({ '/auth/me': sessionFor('artist') });
    renderRoutes('/admin/users');

    await waitFor(() => {
      expect(screen.getByText('login screen')).toBeInTheDocument();
    });
    expect(screen.queryByText('admin users table')).not.toBeInTheDocument();
  });

  it('bounces a signed-in artist away from the admin surface to their own workspace', async () => {
    localStorage.setItem('artist-adda.token', 'test-token');
    mockApi({ '/auth/me': sessionFor('artist') });
    renderRoutes('/admin/users');

    await waitFor(() => {
      expect(screen.getByText('artist dashboard')).toBeInTheDocument();
    });
    expect(screen.queryByText('admin users table')).not.toBeInTheDocument();
  });

  it('bounces a label out of the artist workspace too', async () => {
    localStorage.setItem('artist-adda.token', 'test-token');
    mockApi({ '/auth/me': sessionFor('label') });
    renderRoutes('/artist/songs');

    await waitFor(() => {
      expect(screen.getByText('label dashboard')).toBeInTheDocument();
    });
  });

  it('renders the page for the role that owns it', async () => {
    localStorage.setItem('artist-adda.token', 'test-token');
    mockApi({ '/auth/me': sessionFor('admin') });
    renderRoutes('/admin/users');

    await waitFor(() => {
      expect(screen.getByText('admin users table')).toBeInTheDocument();
    });
  });

  it('holds the page back while the session is still being restored', async () => {
    localStorage.setItem('artist-adda.token', 'test-token');
    global.fetch = vi.fn(() => new Promise(() => {}));
    renderRoutes('/admin/users');

    await waitFor(() => {
      expect(screen.getByText(/restoring your session/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('admin users table')).not.toBeInTheDocument();
    expect(screen.queryByText('login screen')).not.toBeInTheDocument();
  });
});

function renderDiscover() {
  return render(
    <MemoryRouter initialEntries={['/discover']}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/discover" element={<Discover />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('failed requests surface an actionable error', () => {
  it('shows the API message, the field detail and a retry control', async () => {
    mockApi({
      '/discover/songs': apiFailure(400, {
        error: {
          message: 'Please correct the highlighted fields.',
          code: 'VALIDATION_ERROR',
          details: [{ field: 'genre', message: 'That genre is not on the platform' }],
        },
      }),
    });
    renderDiscover();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/please correct the highlighted fields/i);
    expect(alert).toHaveTextContent(/genre: that genre is not on the platform/i);
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    // No catalogue and no "empty" lie while the request is broken.
    expect(screen.queryByText(/nothing matches those filters/i)).not.toBeInTheDocument();
  });

  it('lets the reader retry the request', async () => {
    mockApi({
      '/discover/songs': apiFailure(500, {
        error: { message: 'The catalogue is temporarily unavailable.', code: 'ERROR' },
      }),
    });
    renderDiscover();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/temporarily unavailable/i);

    const callsBefore = global.fetch.mock.calls.filter(([input]) =>
      String(input).includes('/discover/songs'),
    ).length;

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      const callsAfter = global.fetch.mock.calls.filter(([input]) =>
        String(input).includes('/discover/songs'),
      ).length;
      expect(callsAfter).toBeGreaterThan(callsBefore);
    });
  });

  it('does not claim the catalogue is empty when the request fails', async () => {
    mockApi({
      '/discover/songs': apiFailure(403, {
        error: { message: 'Discovery is currently disabled.', code: 'FORBIDDEN' },
      }),
    });
    renderDiscover();

    await screen.findByRole('alert');
    expect(screen.queryByText(/nothing matches those filters/i)).not.toBeInTheDocument();
  });
});

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/artist" element={<div>artist dashboard</div>} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('sign-in failures', () => {
  it('shows the field-level reason a sign-in was rejected', async () => {
    mockApi({
      '/auth/login': apiFailure(400, {
        error: {
          message: 'Please correct the highlighted fields.',
          code: 'VALIDATION_ERROR',
          details: [{ field: 'email', message: 'That email is not registered' }],
        },
      }),
    });
    const { container } = renderLogin();

    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: 'nobody@test.local' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'WrongPass123' } });
    fireEvent.submit(container.querySelector('form'));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/please correct the highlighted fields/i);
    expect(screen.getByText('That email is not registered')).toBeInTheDocument();
    // A rejected sign-in must not navigate anywhere.
    expect(screen.queryByText('artist dashboard')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).not.toBeDisabled();
  });

  it('reports an unreachable API instead of failing silently', async () => {
    global.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const { container } = renderLogin();

    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: 'nobody@test.local' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'WhateverPass1' } });
    fireEvent.submit(container.querySelector('form'));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/cannot reach the artist adda api/i);
  });
});
