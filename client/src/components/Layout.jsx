import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, clearToken } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { dashboardPath } from '../lib/format.js';
import { Avatar } from './ui.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';
import {
  BellIcon,
  ChevronDownIcon,
  CloseIcon,
  LogOutIcon,
  MenuIcon,
  MessageIcon,
  SearchIcon,
} from './Icons.jsx';

function navItemsFor(auth) {
  if (auth.isAdmin) {
    return [
      { to: '/admin', label: 'Overview' },
      { to: '/admin/submissions', label: 'Submissions' },
      { to: '/admin/labels', label: 'Labels' },
      { to: '/admin/users', label: 'People' },
      { to: '/messages', label: 'Messages' },
    ];
  }
  if (auth.isArtist) {
    return [
      { to: '/artist', label: 'Dashboard', end: true },
      { to: '/discover', label: 'Discover' },
      { to: '/artist/profile', label: 'Profile' },
      { to: '/proposals', label: 'Proposals' },
      { to: '/messages', label: 'Messages' },
    ];
  }
  if (auth.isLabel) {
    return [
      { to: '/label', label: 'Dashboard', end: true },
      { to: '/label/browse', label: 'Browse' },
      { to: '/label/shortlist', label: 'Shortlist' },
      { to: '/proposals', label: 'Proposals' },
      { to: '/messages', label: 'Messages' },
    ];
  }
  return [
    { to: '/discover', label: 'Discover' },
    { to: '/artists', label: 'Artists' },
    { to: '/labels', label: 'Labels' },
    { to: '/how-it-works', label: 'How it works' },
  ];
}

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Artist Adda home">
      <span>
        Artist<span className="brand-mark">.</span>Adda
      </span>
      <span className="brand-sub">A&amp;R desk</span>
    </Link>
  );
}

function UserMenu({ auth, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="user-menu-trigger"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
      >
        <Avatar name={auth.displayName} src={auth.user?.avatarUrl} size="sm" />
        <ChevronDownIcon />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            className="user-menu-panel"
            role="menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
          <div className="user-menu-head">
            <div className="user-menu-name">{auth.displayName}</div>
            <div className="user-menu-email">{auth.user?.email}</div>
            <div className="badge badge-neutral mt-2" style={{ marginTop: '0.5rem' }}>
              {auth.user?.role}
            </div>
          </div>
          <Link className="user-menu-item" to={dashboardPath(auth.user?.role)} role="menuitem">
            Dashboard
          </Link>
          {auth.isArtist ? (
            <Link className="user-menu-item" to="/artist/profile" role="menuitem">
              Artist profile
            </Link>
          ) : null}
          {auth.isLabel ? (
            <Link className="user-menu-item" to="/label/profile" role="menuitem">
              Label profile
            </Link>
          ) : null}
          <Link className="user-menu-item" to="/notifications" role="menuitem">
            Notifications
          </Link>
          <Link className="user-menu-item" to="/agreements" role="menuitem">
            Agreements
          </Link>
            <button type="button" className="user-menu-item" onClick={onSignOut} role="menuitem">
              Sign out <LogOutIcon />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function Layout() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [footerQuery, setFooterQuery] = useState('');

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!auth.isAuthenticated) {
      setUnread(0);
      setUnreadMessages(0);
      return undefined;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const [notifications, conversations] = await Promise.all([
          api.get('/notifications/unread-count'),
          api.get('/conversations'),
        ]);
        if (!cancelled) {
          setUnread(notifications.unread || 0);
          setUnreadMessages(conversations.unread || 0);
        }
      } catch {
        /* badge failures are never fatal */
      }
    };
    load();
    const timer = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [auth.isAuthenticated, location.pathname]);

  const signOut = () => {
    clearToken();
    auth.logout();
    navigate('/');
  };

  const items = navItemsFor(auth);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="nav">
        <div className="container nav-inner">
          <Brand />

          <nav className="nav-links" aria-label="Primary">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="nav-actions">
            <ThemeToggle />
            {auth.isAuthenticated ? (
              <>
                <Link to="/messages" className="nav-bell" aria-label="Messages">
                  <MessageIcon size={17} />
                  {unreadMessages > 0 ? <span className="nav-bell-dot">{unreadMessages}</span> : null}
                </Link>
                <Link
                  to="/notifications"
                  className="nav-bell"
                  aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
                >
                  <BellIcon size={17} />
                  {unread > 0 ? <span className="nav-bell-dot">{unread > 9 ? '9+' : unread}</span> : null}
                </Link>
                <UserMenu auth={auth} onSignOut={signOut} />
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Join the adda
                </Link>
              </>
            )}
            <button
              type="button"
              className="mobile-toggle"
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              onClick={() => setMobileOpen((value) => !value)}
            >
              <span className="visually-hidden">Toggle navigation</span>
              <span className="mobile-toggle-lines" aria-hidden="true">
                <span className="mobile-toggle-line mobile-toggle-line-top" />
                <span className="mobile-toggle-line mobile-toggle-line-bottom" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            className="mobile-menu-panel"
            id="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
          <nav className="mobile-menu" aria-label="Mobile">
            {items.map((item, idx) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                style={{ animationDelay: `${Math.min(idx * 60, 400)}ms` }}
                className={({ isActive }) => `nav-link mobile-menu-item ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
            {!auth.isAuthenticated ? (
              <>
                <NavLink
                  to="/login"
                  style={{ animationDelay: `${Math.min(items.length * 60, 400)}ms` }}
                  className="nav-link mobile-menu-item"
                >
                  Sign in
                </NavLink>
                <NavLink
                  to="/register"
                  style={{ animationDelay: `${Math.min((items.length + 1) * 60, 400)}ms` }}
                  className="nav-link mobile-menu-item"
                >
                  Create an account
                </NavLink>
              </>
            ) : (
              <button
                type="button"
                style={{ animationDelay: `${Math.min(items.length * 60, 400)}ms` }}
                className="nav-link mobile-menu-item"
                onClick={signOut}
              >
                Sign out
              </button>
            )}
            <div
              className="mobile-menu-item mt-4"
              style={{ animationDelay: `${Math.min((items.length + 2) * 60, 400)}ms` }}
            >
              <ThemeToggle className="theme-toggle-block" />
            </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <main className="main" id="main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <Brand />
              <p className="footer-note mt-4">
                An independent marketplace for original music. Artists keep their copyright, and
                Artist Adda records licences rather than ownership transfers.
              </p>
              <form
                className="row mt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = footerQuery.trim();
                  navigate(value ? `/discover?q=${encodeURIComponent(value)}` : '/discover');
                }}
                aria-label="Search the platform"
              >
                <label className="visually-hidden" htmlFor="footer-search">
                  Search songs and artists
                </label>
                <input
                  id="footer-search"
                  className="input"
                  placeholder="Search songs or artists"
                  style={{ maxWidth: 260 }}
                  value={footerQuery}
                  onChange={(event) => setFooterQuery(event.target.value)}
                />
                <button type="submit" className="btn btn-secondary btn-icon" aria-label="Search">
                  <SearchIcon />
                </button>
              </form>
            </div>
            <div>
              <h4>Platform</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/discover">Discover songs</Link>
                </li>
                <li>
                  <Link to="/artists">Artists</Link>
                </li>
                <li>
                  <Link to="/labels">Labels</Link>
                </li>
                <li>
                  <Link to="/how-it-works">How it works</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>For artists</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/register?role=artist">Submit a song</Link>
                </li>
                <li>
                  <Link to="/how-it-works">Rights &amp; licensing</Link>
                </li>
                <li>
                  <Link to="/login">Artist dashboard</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>For labels</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/register?role=label">Apply for verification</Link>
                </li>
                <li>
                  <Link to="/login">Label dashboard</Link>
                </li>
                <li>
                  <Link to="/discover">Public submissions</Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Artist Adda. Independent music, documented.</span>
            <div className="row" style={{ gap: 'var(--space-200)' }}>
              <Link to="/privacy" className="caption-4">
                Privacy policy
              </Link>
              <Link to="/terms" className="caption-4">
                Terms of use
              </Link>
            </div>
            <span className="mono">
              No copyright is transferred through this platform. Every agreement requires artist consent.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Layout;
