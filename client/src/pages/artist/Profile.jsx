import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Avatar,
  ErrorState,
  Field,
  Loading,
  Select,
  TextArea,
  TextInput,
} from '../../components/ui.jsx';
import { UploadIcon } from '../../components/Icons.jsx';

const SOCIAL_FIELDS = [
  ['instagram', 'Instagram'],
  ['youtube', 'YouTube'],
  ['spotify', 'Spotify'],
  ['soundcloud', 'SoundCloud'],
  ['x', 'X / Twitter'],
  ['website', 'Website'],
];

export default function ArtistProfilePage() {
  const auth = useAuth();
  const toast = useToast();
  const avatarInput = useRef(null);
  const coverInput = useRef(null);

  const [profile, setProfile] = useState(null);
  const [completeness, setCompleteness] = useState(0);
  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [portfolio, setPortfolio] = useState({ title: '', url: '', type: 'track', description: '' });
  const [portfolioError, setPortfolioError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get('/artists/me'), api.get('/discover/meta')])
      .then(([profileRes, metaRes]) => {
        if (cancelled) return;
        setProfile(profileRes.profile);
        setCompleteness(profileRes.completeness);
        setForm({
          stageName: profileRes.profile.stageName || '',
          tagline: profileRes.profile.tagline || '',
          bio: profileRes.profile.bio || '',
          genres: profileRes.profile.genres || [],
          languages: profileRes.profile.languages || [],
          skills: (profileRes.profile.skills || []).join(', '),
          city: profileRes.profile.city || '',
          country: profileRes.profile.country || '',
          socials: { ...profileRes.profile.socials },
        });
        setMeta({ genres: metaRes.genres || [], languages: metaRes.languages || [] });
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (key, value) => {
    setForm((current) => {
      const list = current[key];
      return {
        ...current,
        [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value],
      };
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        stageName: form.stageName,
        tagline: form.tagline,
        bio: form.bio,
        genres: form.genres,
        languages: form.languages,
        skills: form.skills
          .split(',')
          .map((skill) => skill.trim())
          .filter(Boolean),
        city: form.city,
        country: form.country,
        socials: form.socials,
      };
      const response = await api.patch('/artists/me', payload);
      setProfile(response.profile);
      setCompleteness(response.completeness);
      await auth.refresh();
      toast.success('Profile saved', 'Labels will see these details next to your songs.');
    } catch (requestError) {
      setError(requestError);
      toast.error('Could not save', requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const upload = async (kind, file) => {
    if (!file) return;
    const body = new FormData();
    body.append('image', file);
    try {
      await api.upload(`/artists/me/${kind}`, body);
      const response = await api.get('/artists/me');
      setProfile(response.profile);
      setCompleteness(response.completeness);
      await auth.refresh();
      toast.success(kind === 'avatar' ? 'Photo updated' : 'Cover updated');
    } catch (requestError) {
      toast.error('Upload failed', requestError.message);
    }
  };

  const addPortfolio = async (event) => {
    event.preventDefault();
    setPortfolioError(null);
    try {
      const response = await api.post('/artists/me/portfolio', portfolio);
      setProfile(response.profile);
      setPortfolio({ title: '', url: '', type: 'track', description: '' });
      toast.success('Portfolio item added');
    } catch (requestError) {
      setPortfolioError(requestError);
    }
  };

  const removePortfolio = async (itemId) => {
    try {
      const response = await api.del(`/artists/me/portfolio/${itemId}`);
      setProfile(response.profile);
      toast.success('Removed');
    } catch (requestError) {
      toast.error('Could not remove', requestError.message);
    }
  };

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={4} label="Loading your profile" />
      </div>
    );
  }

  if (error && !form) {
    return (
      <div className="container section">
        <ErrorState error={error} />
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Artist profile</span>
          <h1>How labels see you</h1>
          <p>A complete profile is the difference between a click and a listen. Nothing here is public until you submit a song.</p>
        </div>
        <div className="page-head-actions">
          <div className="metric" style={{ minWidth: 180 }}>
            <span className="metric-label">Profile completeness</span>
            <span className="metric-value">{completeness}%</span>
            <div className="progress" style={{ marginTop: '0.375rem' }}>
              <div className="progress-fill" style={{ width: `${completeness}%` }} />
            </div>
          </div>
        </div>
      </div>

      {error ? <ErrorState error={error} /> : null}

      <div className="split">
        <form onSubmit={save} className="stack-lg">
          <div className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Identity
              </h2>
            </div>
            <div className="panel-body">
              <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
                <Avatar name={profile?.stageName} src={profile?.avatarUrl} size="lg" />
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => avatarInput.current?.click()}
                  >
                    <UploadIcon size={14} /> Change photo
                  </button>
                  <input
                    ref={avatarInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(event) => upload('avatar', event.target.files?.[0])}
                  />
                  <p className="field-hint mt-2">JPG, PNG or WebP, up to 5MB.</p>
                </div>
                <div style={{ marginLeft: 'auto' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => coverInput.current?.click()}
                  >
                    <UploadIcon size={14} /> Change cover
                  </button>
                  <input
                    ref={coverInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(event) => upload('cover', event.target.files?.[0])}
                  />
                </div>
              </div>

              <Field label="Artist / stage name" htmlFor="stageName">
                <TextInput
                  id="stageName"
                  value={form.stageName}
                  onChange={(event) => setForm({ ...form, stageName: event.target.value })}
                  required
                />
              </Field>
              <Field label="Tagline" htmlFor="tagline" optional hint="One line that sums up your sound.">
                <TextInput
                  id="tagline"
                  value={form.tagline}
                  maxLength={160}
                  onChange={(event) => setForm({ ...form, tagline: event.target.value })}
                />
              </Field>
              <Field label="Biography" htmlFor="bio" hint={`${form.bio.length}/2000`}>
                <TextArea
                  id="bio"
                  value={form.bio}
                  maxLength={2000}
                  onChange={(event) => setForm({ ...form, bio: event.target.value })}
                  placeholder="Where you record, who you write with, what you are building toward."
                />
              </Field>
              <div className="grid grid-2">
                <Field label="City" htmlFor="city" optional>
                  <TextInput
                    id="city"
                    value={form.city}
                    onChange={(event) => setForm({ ...form, city: event.target.value })}
                  />
                </Field>
                <Field label="Country" htmlFor="country" optional>
                  <TextInput
                    id="country"
                    value={form.country}
                    onChange={(event) => setForm({ ...form, country: event.target.value })}
                  />
                </Field>
              </div>
              <Field label="Skills" htmlFor="skills" optional hint="Comma separated — vocals, production, mixing…">
                <TextInput
                  id="skills"
                  value={form.skills}
                  onChange={(event) => setForm({ ...form, skills: event.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Sound &amp; language
              </h2>
            </div>
            <div className="panel-body">
              <Field label="Genres" hint={`${form.genres.length} selected`}>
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
              <Field label="Languages" hint={`${form.languages.length} selected`} className="mb-0">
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
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Links
              </h2>
            </div>
            <div className="panel-body">
              <div className="grid grid-2">
                {SOCIAL_FIELDS.map(([key, label]) => (
                  <Field key={key} label={label} htmlFor={`social-${key}`} optional>
                    <TextInput
                      id={`social-${key}`}
                      type="url"
                      placeholder="https://"
                      value={form.socials[key] || ''}
                      onChange={(event) =>
                        setForm({ ...form, socials: { ...form.socials, [key]: event.target.value } })
                      }
                    />
                  </Field>
                ))}
              </div>
            </div>
          </div>

          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>

        <aside className="stack">
          <div className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                Portfolio
              </h2>
              <span className="pill-count">{profile?.portfolio?.length || 0}/12</span>
            </div>
            <div className="panel-body">
              {profile?.portfolio?.length ? (
                <ul className="stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {profile.portfolio.map((item) => (
                    <li key={item.id} className="row-between">
                      <div style={{ minWidth: 0 }}>
                        <span className="text-sm truncate" style={{ display: 'block' }}>
                          {item.title}
                        </span>
                        <span className="field-hint">{item.type}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removePortfolio(item.id)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="field-hint" style={{ marginBottom: 0 }}>
                  Add videos, live sets or press links. Labels use this to judge the act, not just the track.
                </p>
              )}

              <hr />
              <form onSubmit={addPortfolio}>
                <Field label="Title" htmlFor="portfolio-title">
                  <TextInput
                    id="portfolio-title"
                    value={portfolio.title}
                    onChange={(event) => setPortfolio({ ...portfolio, title: event.target.value })}
                    required
                  />
                </Field>
                <Field label="Link" htmlFor="portfolio-url" error={portfolioError?.fieldError('url')}>
                  <TextInput
                    id="portfolio-url"
                    type="url"
                    placeholder="https://"
                    value={portfolio.url}
                    onChange={(event) => setPortfolio({ ...portfolio, url: event.target.value })}
                    required
                  />
                </Field>
                <Field label="Type" htmlFor="portfolio-type">
                  <Select
                    id="portfolio-type"
                    value={portfolio.type}
                    onChange={(event) => setPortfolio({ ...portfolio, type: event.target.value })}
                  >
                    <option value="track">Track</option>
                    <option value="video">Video</option>
                    <option value="live">Live</option>
                    <option value="press">Press</option>
                    <option value="other">Other</option>
                  </Select>
                </Field>
                <button type="submit" className="btn btn-secondary btn-sm btn-block">
                  Add portfolio item
                </button>
              </form>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 'var(--text-lg)' }}>What labels look for</h3>
            <ul className="text-sm" style={{ paddingLeft: '1.1rem', margin: 0, lineHeight: 1.8 }}>
              <li>A specific genre and language, not everything at once.</li>
              <li>Credits that match the recording.</li>
              <li>Some evidence the act performs or releases.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
