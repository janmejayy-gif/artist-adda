import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Select, TextInput } from '../components/ui.jsx';
import { AlertIcon, ArrowRightIcon } from '../components/Icons.jsx';
import { dashboardPath } from '../lib/format.js';

export default function Register() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'label' ? 'label' : 'artist';

  const [role, setRole] = useState(initialRole);
  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    stageName: '',
    labelName: '',
    labelType: 'independent',
    website: '',
    city: '',
    genres: [],
    languages: [],
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/discover/meta')
      .then((data) => setMeta({ genres: data.genres || [], languages: data.languages || [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (auth.isAuthenticated) navigate(dashboardPath(auth.user.role), { replace: true });
  }, [auth.isAuthenticated, auth.user, navigate]);

  const toggle = (key, value) => {
    setForm((current) => {
      const list = current[key];
      return {
        ...current,
        [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value].slice(0, 8),
      };
    });
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        role,
        genres: form.genres,
        languages: form.languages,
      };
      if (form.website.trim()) payload.website = form.website.trim();
      if (role === 'artist') {
        payload.stageName = form.stageName || form.name;
      } else {
        payload.labelName = form.labelName;
        payload.labelType = form.labelType;
      }
      const session = await auth.register(payload);
      navigate(dashboardPath(session.user.role), { replace: true });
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
          <span className="eyebrow">Create an account</span>
          <h1>Join the adda</h1>
          <p className="text-sm text-muted mb-6">
            Choose the side of the desk you sit on. You can complete the rest of your profile after signing
            up.
          </p>

          <div className="role-toggle" role="group" aria-label="Account type">
            <button
              type="button"
              className="role-option"
              aria-pressed={role === 'artist'}
              onClick={() => setRole('artist')}
            >
              <strong>I am an artist</strong>
              <span>Submit original music</span>
            </button>
            <button
              type="button"
              className="role-option"
              aria-pressed={role === 'label'}
              onClick={() => setRole('label')}
            >
              <strong>I represent a label</strong>
              <span>Review and license</span>
            </button>
          </div>

          {error ? (
            <div className="alert alert-error" role="alert">
              <AlertIcon />
              <span>{error.message}</span>
            </div>
          ) : null}

          <form onSubmit={onSubmit} noValidate>
            <Field label="Your name" htmlFor="name" error={error?.fieldError('name')}>
              <TextInput
                id="name"
                autoComplete="name"
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </Field>

            {role === 'artist' ? (
              <Field
                label="Artist / stage name"
                htmlFor="stageName"
                hint="This is the name labels see on your submissions."
                error={error?.fieldError('stageName')}
              >
                <TextInput
                  id="stageName"
                  value={form.stageName}
                  onChange={(event) => setForm({ ...form, stageName: event.target.value })}
                  placeholder={form.name || 'Your artist name'}
                />
              </Field>
            ) : (
              <>
                <Field label="Label name" htmlFor="labelName" error={error?.fieldError('labelName')}>
                  <TextInput
                    id="labelName"
                    required
                    value={form.labelName}
                    onChange={(event) => setForm({ ...form, labelName: event.target.value })}
                  />
                </Field>
                <Field label="Label type" htmlFor="labelType">
                  <Select
                    id="labelType"
                    value={form.labelType}
                    onChange={(event) => setForm({ ...form, labelType: event.target.value })}
                  >
                    <option value="independent">Independent</option>
                    <option value="major">Major</option>
                    <option value="sublabel">Sub-label</option>
                    <option value="distributor">Distributor</option>
                    <option value="publisher">Publisher</option>
                  </Select>
                </Field>
              </>
            )}

            <Field label="Email" htmlFor="email" error={error?.fieldError('email')}>
              <TextInput
                id="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>

            <Field
              label="Password"
              htmlFor="password"
              hint="At least 8 characters, with one letter and one number."
              error={error?.fieldError('password')}
            >
              <TextInput
                id="password"
                type="password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </Field>

            <Field label="Website" htmlFor="website" optional error={error?.fieldError('website')}>
              <TextInput
                id="website"
                type="url"
                placeholder="https://"
                value={form.website}
                onChange={(event) => setForm({ ...form, website: event.target.value })}
              />
            </Field>

            <Field
              label={role === 'artist' ? 'Your genres' : 'Genres you sign'}
              hint={`Pick up to 8. ${form.genres.length} selected.`}
            >
              <div className="chip-row">
                {meta.genres.map((genre) => (
                  <button
                    type="button"
                    key={genre}
                    className="tag"
                    aria-pressed={form.genres.includes(genre)}
                    onClick={() => toggle('genres', genre)}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Languages" hint={`Pick up to 8. ${form.languages.length} selected.`}>
              <div className="chip-row">
                {meta.languages.map((language) => (
                  <button
                    type="button"
                    key={language}
                    className="tag"
                    aria-pressed={form.languages.includes(language)}
                    onClick={() => toggle('languages', language)}
                  >
                    {language}
                  </button>
                ))}
              </div>
            </Field>

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? 'Creating account…' : role === 'artist' ? 'Create artist account' : 'Apply as a label'}
              {busy ? null : <ArrowRightIcon />}
            </button>

            <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
              By creating an account you agree that Artist Adda records submission and licensing activity for
              audit purposes. Copyright in your work is never transferred to the platform.
            </p>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>

        <aside className="auth-aside">
          <h2>{role === 'artist' ? 'What artists get' : 'What labels get'}</h2>
          {role === 'artist' ? (
            <ul className="auth-aside-list">
              <li>
                <span className="mono-label">01</span>
                <span>
                  <strong>A private workspace</strong> for songs, demos and final masters — nothing is
                  visible to labels until you submit.
                </span>
              </li>
              <li>
                <span className="mono-label">02</span>
                <span>
                  <strong>Real review signals.</strong> See which labels opened your track, who shortlisted
                  it, and who passed — no vanity metrics.
                </span>
              </li>
              <li>
                <span className="mono-label">03</span>
                <span>
                  <strong>Documented agreements.</strong> Licence, distribution, publishing or collaboration
                  terms, versioned and signed by you.
                </span>
              </li>
              <li>
                <span className="mono-label">04</span>
                <span>
                  <strong>Your copyright.</strong> Never transferred by this platform. Ever.
                </span>
              </li>
            </ul>
          ) : (
            <ul className="auth-aside-list">
              <li>
                <span className="mono-label">01</span>
                <span>
                  <strong>A verified-only feed.</strong> Every artist on it has signed an originality
                  declaration before their song entered the queue.
                </span>
              </li>
              <li>
                <span className="mono-label">02</span>
                <span>
                  <strong>Filters that matter.</strong> Genre, language, category, momentum, and full credit
                  sheets.
                </span>
              </li>
              <li>
                <span className="mono-label">03</span>
                <span>
                  <strong>One pipeline.</strong> Shortlist, message, propose, counter, sign — with an audit
                  trail for every step.
                </span>
              </li>
              <li>
                <span className="mono-label">04</span>
                <span>
                  <strong>Verification required.</strong> Upload a document after signup; staff review it
                  before audio unlocks.
                </span>
              </li>
            </ul>
          )}
          <div className="alert mt-6" style={{ marginBottom: 0 }}>
            <span>
              {role === 'artist'
                ? 'You can stay labels-only for as long as you like. Public listing is optional.'
                : 'While verification is pending you can complete your profile and browse metadata, but audio stays locked.'}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
