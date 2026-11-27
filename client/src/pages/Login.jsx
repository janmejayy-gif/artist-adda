import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, TextInput } from '../components/ui.jsx';
import { AlertIcon, ArrowRightIcon } from '../components/Icons.jsx';
import { dashboardPath } from '../lib/format.js';

export default function Login() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const from = location.state?.from;

  useEffect(() => {
    if (auth.isAuthenticated) {
      navigate(from || dashboardPath(auth.user.role), { replace: true });
    }
  }, [auth.isAuthenticated, auth.user, from, navigate]);

  const onSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await auth.login(form);
      navigate(from || dashboardPath(session.user.role), { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-wrap">
        <div className="auth-card">
          <span className="eyebrow">Sign in</span>
          <h1>Back to the desk</h1>
          <p className="text-sm text-muted mb-6">
            Artists, labels and platform staff use the same door — you land on the workspace that belongs to
            your account.
          </p>

          {error ? (
            <div className="alert alert-error" role="alert">
              <AlertIcon />
              <span>{error.message}</span>
            </div>
          ) : null}

          <form onSubmit={onSubmit} noValidate>
            <Field label="Email" htmlFor="email" error={error?.fieldError('email')}>
              <TextInput
                id="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                error={error?.fieldError('email')}
              />
            </Field>
            <Field label="Password" htmlFor="password" error={error?.fieldError('password')}>
              <TextInput
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </Field>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
              {busy ? null : <ArrowRightIcon />}
            </button>
          </form>

          <p className="auth-switch">
            New here? <Link to="/register">Create an account</Link> — artists join instantly, labels after
            verification.
          </p>
        </div>

        <aside className="auth-aside">
          <h2>What happens after you sign in</h2>
          <p className="text-sm text-muted">
            Your workspace is built around the work, not around metrics you cannot act on.
          </p>
          <ul className="auth-aside-list">
            <li>
              <span className="mono-label">A</span>
              <span>
                <strong>Artists</strong> see every submission, its exact status, which labels opened it, and
                what is waiting on them.
              </span>
            </li>
            <li>
              <span className="mono-label">L</span>
              <span>
                <strong>Labels</strong> get a filtered review feed, private notes, a shortlist, and a
                proposal builder with versioned terms.
              </span>
            </li>
            <li>
              <span className="mono-label">P</span>
              <span>
                <strong>Platform staff</strong> handle label verification, moderation, abuse reports and
                platform-wide settings.
              </span>
            </li>
          </ul>
          <div className="alert mt-6" style={{ marginBottom: 0 }}>
            <span>
              Sessions last seven days. Changing your password signs every existing session out — including
              this one, after the change.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
