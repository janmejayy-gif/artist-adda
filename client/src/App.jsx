import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import IntroVideo, { hasSeenIntro } from './components/IntroVideo.jsx';
import Landing from './pages/Landing.jsx';
import HowItWorks from './pages/HowItWorks.jsx';
import Discover from './pages/Discover.jsx';
import Artists from './pages/Artists.jsx';
import ArtistDetail from './pages/ArtistDetail.jsx';
import Labels from './pages/Labels.jsx';
import LabelDetail from './pages/LabelDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';
import { PrivacyPolicy, TermsOfUse } from './pages/LegalPage.jsx';
import ArtistDashboard from './pages/artist/Dashboard.jsx';
import ArtistProfilePage from './pages/artist/Profile.jsx';
import NewSong from './pages/artist/NewSong.jsx';
import SongEditor from './pages/artist/SongEditor.jsx';
import SubmissionDetail from './pages/SubmissionDetail.jsx';
import LabelDashboard from './pages/label/Dashboard.jsx';
import LabelProfilePage from './pages/label/Profile.jsx';
import LabelBrowse from './pages/label/Browse.jsx';
import LabelShortlist from './pages/label/Shortlist.jsx';
import AdminOverview from './pages/admin/Overview.jsx';
import AdminUsers from './pages/admin/Users.jsx';
import AdminLabels from './pages/admin/Labels.jsx';
import AdminSubmissions from './pages/admin/Submissions.jsx';
import AdminReports from './pages/admin/Reports.jsx';
import AdminSettings from './pages/admin/Settings.jsx';
import AdminAudit from './pages/admin/Audit.jsx';
import Messages from './pages/Messages.jsx';
import Notifications from './pages/Notifications.jsx';
import Proposals from './pages/Proposals.jsx';
import ProposalDetail from './pages/ProposalDetail.jsx';
import Agreements from './pages/Agreements.jsx';
import AgreementDetail from './pages/AgreementDetail.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [pathname]);
  return null;
}

const reducedMotion = () => {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
};

/**
 * Shows the cinematic intro once per browser session, on the landing page only.
 * Visitors who ask for reduced motion never see it.
 */
function IntroGate() {
  const { pathname } = useLocation();
  const [show, setShow] = useState(
    () => pathname === '/' && !hasSeenIntro() && !reducedMotion(),
  );

  if (!show) return null;
  return <IntroVideo onDone={() => setShow(false)} />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ScrollToTop />
      <IntroGate />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="discover" element={<Discover />} />
          <Route path="artists" element={<Artists />} />
          <Route path="artists/:id" element={<ArtistDetail />} />
          <Route path="labels" element={<Labels />} />
          <Route path="labels/:id" element={<LabelDetail />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="privacy" element={<PrivacyPolicy />} />
          <Route path="terms" element={<TermsOfUse />} />

          {/* Shared detail pages: the UI adapts to the signed-in role. */}
          <Route
            path="submissions/:id"
            element={
              <ProtectedRoute>
                <SubmissionDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="proposals"
            element={
              <ProtectedRoute roles={['artist', 'label']}>
                <Proposals />
              </ProtectedRoute>
            }
          />
          <Route
            path="proposals/:id"
            element={
              <ProtectedRoute roles={['artist', 'label']}>
                <ProposalDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="agreements"
            element={
              <ProtectedRoute roles={['artist', 'label', 'admin']}>
                <Agreements />
              </ProtectedRoute>
            }
          />
          <Route
            path="agreements/:id"
            element={
              <ProtectedRoute roles={['artist', 'label', 'admin']}>
                <AgreementDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="messages"
            element={
              <ProtectedRoute>
                <Messages />
              </ProtectedRoute>
            }
          />
          <Route
            path="messages/:id"
            element={
              <ProtectedRoute>
                <Messages />
              </ProtectedRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <ProtectedRoute>
                <Notifications />
              </ProtectedRoute>
            }
          />

          {/* Artist workspace */}
          <Route
            path="artist"
            element={
              <ProtectedRoute roles={['artist']}>
                <ArtistDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="artist/profile"
            element={
              <ProtectedRoute roles={['artist']}>
                <ArtistProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="artist/songs/new"
            element={
              <ProtectedRoute roles={['artist']}>
                <NewSong />
              </ProtectedRoute>
            }
          />
          <Route
            path="artist/songs/:id"
            element={
              <ProtectedRoute roles={['artist']}>
                <SongEditor />
              </ProtectedRoute>
            }
          />
          <Route
            path="artist/submissions/:id"
            element={
              <ProtectedRoute roles={['artist']}>
                <SubmissionDetail />
              </ProtectedRoute>
            }
          />

          {/* Label workspace */}
          <Route
            path="label"
            element={
              <ProtectedRoute roles={['label']}>
                <LabelDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="label/profile"
            element={
              <ProtectedRoute roles={['label']}>
                <LabelProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="label/browse"
            element={
              <ProtectedRoute roles={['label']}>
                <LabelBrowse />
              </ProtectedRoute>
            }
          />
          <Route
            path="label/shortlist"
            element={
              <ProtectedRoute roles={['label']}>
                <LabelShortlist />
              </ProtectedRoute>
            }
          />
          <Route
            path="label/submissions/:id"
            element={
              <ProtectedRoute roles={['label']}>
                <SubmissionDetail />
              </ProtectedRoute>
            }
          />

          {/* Admin */}
          <Route
            path="admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminOverview />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/users"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/labels"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminLabels />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/submissions"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminSubmissions />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/reports"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/settings"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/audit"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminAudit />
              </ProtectedRoute>
            }
          />

          <Route path="dashboard" element={<RoleRedirect />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </MotionConfig>
  );
}

function RoleRedirect() {
  const location = useLocation();
  void location;
  return <Navigate to="/" replace />;
}
