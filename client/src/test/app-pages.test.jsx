import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { mockApi, sessionFor, proposal as fixturesProposal } from './fixtures.js';

import ArtistDashboard from '../pages/artist/Dashboard.jsx';
import ArtistProfile from '../pages/artist/Profile.jsx';
import NewSong from '../pages/artist/NewSong.jsx';
import SongEditor from '../pages/artist/SongEditor.jsx';
import LabelDashboard from '../pages/label/Dashboard.jsx';
import LabelProfile from '../pages/label/Profile.jsx';
import LabelBrowse from '../pages/label/Browse.jsx';
import LabelShortlist from '../pages/label/Shortlist.jsx';
import AdminOverview from '../pages/admin/Overview.jsx';
import AdminUsers from '../pages/admin/Users.jsx';
import AdminLabels from '../pages/admin/Labels.jsx';
import AdminSubmissions from '../pages/admin/Submissions.jsx';
import AdminReports from '../pages/admin/Reports.jsx';
import AdminSettings from '../pages/admin/Settings.jsx';
import AdminAudit from '../pages/admin/Audit.jsx';
import SubmissionDetail from '../pages/SubmissionDetail.jsx';
import Messages from '../pages/Messages.jsx';
import Notifications from '../pages/Notifications.jsx';
import Proposals from '../pages/Proposals.jsx';
import ProposalDetail from '../pages/ProposalDetail.jsx';
import Agreements from '../pages/Agreements.jsx';
import AgreementDetail from '../pages/AgreementDetail.jsx';

function renderAs(role, element, { route = '/', path = '*' } = {}) {
  localStorage.setItem('artist-adda.token', 'test-token');
  mockApi({ '/auth/me': sessionFor(role) });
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

describe('artist workspace', () => {
  it('renders the dashboard with real metrics and the catalogue', async () => {
    renderAs('artist', <ArtistDashboard />, { route: '/artist' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/good to see you, meera rao/i);
    });
    expect(screen.getByText(/label views/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('Monsoon Letters').length).toBeGreaterThan(0);
    });
  });

  it('renders the song editor with audio, declaration and submit panel', async () => {
    renderAs('artist', <SongEditor />, { route: '/artist/songs/song-1', path: '/artist/songs/:id' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/monsoon letters/i);
    });
    expect(screen.getByText(/rights declaration/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit to label feed/i })).toBeInTheDocument();
    // Already declared and audio uploaded, so the submit button is enabled.
    expect(screen.getByRole('button', { name: /submit to label feed/i })).not.toBeDisabled();
  });

  it('renders the profile editor with completeness', async () => {
    renderAs('artist', <ArtistProfile />, { route: '/artist/profile' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/how labels see you/i);
    });
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('renders the new song form', async () => {
    renderAs('artist', <NewSong />, { route: '/artist/songs/new' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/register the work/i);
    await waitFor(() => {
      expect(screen.getByLabelText(/song title/i)).toBeInTheDocument();
    });
  });

  it('renders the artist view of a submission with private label signals', async () => {
    renderAs('artist', <SubmissionDetail />, {
      route: '/artist/submissions/sub-1',
      path: '/artist/submissions/:id',
    });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/monsoon letters/i);
    });
    expect(screen.getByText(/rights declaration/i)).toBeInTheDocument();
    expect(screen.getByText(/status history/i)).toBeInTheDocument();
  });
});

describe('label workspace', () => {
  it('renders the dashboard with verification state and pipeline', async () => {
    renderAs('label', <LabelDashboard />, { route: '/label' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/third floor records/i);
    });
    expect(screen.getByText(/available now/i)).toBeInTheDocument();
    expect(screen.getByText(/recent reviews/i)).toBeInTheDocument();
  });

  it('renders the review feed with filters', async () => {
    renderAs('label', <LabelBrowse />, { route: '/label/browse' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/submissions open to your label/i);
    });
    await waitFor(() => {
      expect(screen.getByText('Monsoon Letters')).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/genre/i)).toBeInTheDocument();
  });

  it('renders the private shortlist', async () => {
    renderAs('label', <LabelShortlist />, { route: '/label/shortlist' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/shortlist/i);
    });
    await waitFor(() => {
      expect(screen.getByText('Monsoon Letters')).toBeInTheDocument();
    });
    expect(screen.getByText(/“Strong vocal\.”/)).toBeInTheDocument();
  });

  it('renders the label profile with verification controls', async () => {
    renderAs('label', <LabelProfile />, { route: '/label/profile' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/third floor records/i);
    });
    expect(screen.getByText(/upload verification document|replace document/i)).toBeInTheDocument();
  });

  it('renders the label review view of a submission with decision controls', async () => {
    renderAs('label', <SubmissionDetail />, { route: '/label/submissions/sub-1', path: '/label/submissions/:id' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/monsoon letters/i);
    });
    expect(screen.getByRole('button', { name: /shortlist this song/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /express interest/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /propose terms/i })).toBeInTheDocument();
    });
  });
});

describe('admin workspace', () => {
  it('renders the platform overview', async () => {
    renderAs('admin', <AdminOverview />, { route: '/admin' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/state of the adda/i);
    });
    expect(screen.getByText(/label verification queue/i)).toBeInTheDocument();
  });

  it('renders the people table', async () => {
    renderAs('admin', <AdminUsers />, { route: '/admin/users' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/user management/i);
    });
    await waitFor(() => {
      expect(screen.getByText('meera@preview.local')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /suspend/i })).toBeInTheDocument();
  });

  it('renders the label verification queue', async () => {
    renderAs('admin', <AdminLabels />, { route: '/admin/labels' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/label applications/i);
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /review decision/i })).toBeInTheDocument();
    });
  });

  it('renders the moderation table', async () => {
    renderAs('admin', <AdminSubmissions />, { route: '/admin/submissions' });
    await waitFor(() => {
      expect(screen.getByText('Monsoon Letters')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
  });

  it('renders abuse reports', async () => {
    renderAs('admin', <AdminReports />, { route: '/admin/reports' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/abuse reports/i);
    });
    await waitFor(() => {
      expect(screen.getByText(/this melody matches/i)).toBeInTheDocument();
    });
  });

  it('renders platform settings with the announcement loaded', async () => {
    renderAs('admin', <AdminSettings />, { route: '/admin/settings' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/operating rules/i);
    });
    expect(screen.getByDisplayValue(/submissions close on 24 december/i)).toBeInTheDocument();
  });

  it('renders the audit log table', async () => {
    renderAs('admin', <AdminAudit />, { route: '/admin/audit' });
    await waitFor(() => {
      expect(screen.getByText('admin.label.verified')).toBeInTheDocument();
    });
  });
});

describe('communication and rights', () => {
  it('renders the conversation list and thread', async () => {
    renderAs('label', <Messages />, { route: '/messages/conv-1', path: '/messages/:id' });
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^conversations$/i);
    });
    await waitFor(() => {
      expect(screen.getAllByText(/we would love to license this/i).length).toBeGreaterThan(0);
    });
    expect(screen.getByLabelText(/^message$/i)).toBeInTheDocument();
  });

  it('renders notifications with an unread badge', async () => {
    renderAs('artist', <Notifications />, { route: '/notifications' });
    await waitFor(() => {
      expect(screen.getByText(/is interested in "monsoon letters"/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /mark all read/i })).toBeInTheDocument();
  });

  it('renders the proposal list', async () => {
    renderAs('artist', <Proposals />, { route: '/proposals' });
    await waitFor(() => {
      expect(screen.getByText('Monsoon Letters')).toBeInTheDocument();
    });
    expect(screen.getByText(/22% royalty/i)).toBeInTheDocument();
  });

  it('renders a proposal with accept-only artist permissions', async () => {
    localStorage.setItem('artist-adda.token', 'test-token');
    mockApi({
      '/auth/me': sessionFor('artist'),
      '/proposals/prop-1': {
        proposal: {
          ...fixturesProposal,
        },
        submission: { id: 'sub-1', title: 'Monsoon Letters' },
        artist: { stageName: 'Meera Rao' },
        agreementId: null,
        permissions: { canCounter: true, canAccept: true, canDecline: true, canWithdraw: false, isAdmin: false },
      },
    });
    render(
      <MemoryRouter initialEntries={['/proposals/prop-1']}>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path="/proposals/:id" element={<ProposalDetail />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/monsoon letters/i);
    });
    expect(screen.getByRole('button', { name: /accept terms/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /withdraw proposal/i })).not.toBeInTheDocument();
    expect(screen.getByText(/version history/i)).toBeInTheDocument();
  });

  it('renders the agreement with the ownership statement', async () => {
    renderAs('artist', <Agreements />, { route: '/agreements' });
    await waitFor(() => {
      expect(screen.getByText('Monsoon Letters')).toBeInTheDocument();
    });

    renderAs('artist', <AgreementDetail />, { route: '/agreements/agr-1', path: '/agreements/:id' });
    await waitFor(() => {
      expect(screen.getByText(/copyright remains with the artist/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/recorded ownership: retained by the artist/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText(/audit trail/i).length).toBeGreaterThan(0);
    });
  });
});
