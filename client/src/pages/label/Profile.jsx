import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Avatar,
  Badge,
  ErrorState,
  Field,
  Loading,
  Select,
  TextArea,
  TextInput,
} from '../../components/ui.jsx';
import { ShieldIcon, UploadIcon, VerifiedIcon } from '../../components/Icons.jsx';
import { formatDate } from '../../lib/format.js';

export default function LabelProfilePage() {
  const auth = useAuth();
  const toast = useToast();
  const logoInput = useRef(null);
  const docInput = useRef(null);

  const [data, setData] = useState(null);
  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get('/labels/me'), api.get('/discover/meta')])
      .then(([labelRes, metaRes]) => {
        if (cancelled) return;
        setData(labelRes);
        setMeta({ genres: metaRes.genres || [], languages: metaRes.languages || [] });
        setForm({
          labelName: labelRes.profile.labelName || '',
          about: labelRes.profile.about || '',
          website: labelRes.profile.website || '',
          contactEmail: labelRes.profile.contactEmail || '',
          phone: labelRes.profile.phone || '',
          location: labelRes.profile.location || '',
          foundedYear: labelRes.profile.foundedYear || '',
          labelType: labelRes.profile.labelType || 'independent',
          genresOfInterest: labelRes.profile.genresOfInterest || [],
          languagesOfInterest: labelRes.profile.languagesOfInterest || [],
        });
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
    setBusy(true);
    setError(null);
    try {
      const response = await api.patch('/labels/me', {
        ...form,
        foundedYear: form.foundedYear === '' ? null : Number(form.foundedYear),
      });
      setData((current) => ({ ...current, profile: response.profile }));
      await auth.refresh();
      toast.success('Label profile saved');
    } catch (requestError) {
      setError(requestError);
      toast.error('Could not save', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const uploadLogo = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append('image', file);
      await api.upload('/labels/me/logo', body);
      const response = await api.get('/labels/me');
      setData(response);
      await auth.refresh();
      toast.success('Logo updated');
    } catch (requestError) {
      toast.error('Upload failed', requestError.message);
    } finally {
      setUploading(false);
    }
  };

  const uploadDocument = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append('document', file);
      await api.upload('/labels/me/verification-document', body);
      const response = await api.get('/labels/me');
      setData(response);
      toast.success('Document uploaded', 'The platform team will review your label.');
    } catch (requestError) {
      toast.error('Upload failed', requestError.message);
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={4} label="Loading label profile" />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="container section">
        <ErrorState error={error} />
      </div>
    );
  }

  const profile = data.profile;

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Label profile</span>
          <h1>{profile.labelName}</h1>
          <p>What artists see before they agree to talk. Keep it specific — vague labels get ignored.</p>
        </div>
        <div className="page-head-actions">
          {profile.verified ? (
            <Badge tone="success">
              <VerifiedIcon /> Verified {profile.verifiedAt ? formatDate(profile.verifiedAt) : ''}
            </Badge>
          ) : (
            <Badge tone="warning">Verification pending</Badge>
          )}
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
              <div className="row" style={{ gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
                <Avatar name={profile.labelName} src={profile.logoUrl} size="lg" square brand />
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => logoInput.current?.click()}
                    disabled={uploading}
                  >
                    <UploadIcon size={14} /> Change logo
                  </button>
                  <input
                    ref={logoInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(event) => uploadLogo(event.target.files?.[0])}
                  />
                  <p className="field-hint mt-2">Square works best.</p>
                </div>
              </div>

              <Field label="Label name" htmlFor="labelName" error={error?.fieldError('labelName')}>
                <TextInput
                  id="labelName"
                  value={form.labelName}
                  onChange={(event) => setForm({ ...form, labelName: event.target.value })}
                  required
                />
              </Field>
              <Field label="About" htmlFor="about" hint={`${form.about.length}/3000`}>
                <TextArea
                  id="about"
                  value={form.about}
                  onChange={(event) => setForm({ ...form, about: event.target.value })}
                  maxLength={3000}
                  placeholder="Roster, releases, what you do for an artist after signing."
                />
              </Field>
              <div className="grid grid-2">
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
                <Field label="Founded" htmlFor="foundedYear" optional>
                  <TextInput
                    id="foundedYear"
                    type="number"
                    min="1900"
                    max="2100"
                    value={form.foundedYear}
                    onChange={(event) => setForm({ ...form, foundedYear: event.target.value })}
                  />
                </Field>
                <Field label="Location" htmlFor="location" optional>
                  <TextInput
                    id="location"
                    value={form.location}
                    onChange={(event) => setForm({ ...form, location: event.target.value })}
                  />
                </Field>
                <Field label="Website" htmlFor="website" optional>
                  <TextInput
                    id="website"
                    type="url"
                    placeholder="https://"
                    value={form.website}
                    onChange={(event) => setForm({ ...form, website: event.target.value })}
                  />
                </Field>
                <Field label="Contact email" htmlFor="contactEmail" optional>
                  <TextInput
                    id="contactEmail"
                    type="email"
                    value={form.contactEmail}
                    onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
                  />
                </Field>
                <Field label="Phone" htmlFor="phone" optional>
                  <TextInput
                    id="phone"
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                What you sign
              </h2>
            </div>
            <div className="panel-body">
              <Field label="Genres" hint="Artists filter their submissions against these.">
                <div className="chip-row">
                  {meta.genres.map((genre) => (
                    <button
                      type="button"
                      key={genre}
                      className="tag"
                      aria-pressed={form.genresOfInterest.includes(genre)}
                      onClick={() => toggle('genresOfInterest', genre)}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Languages" className="mb-0">
                <div className="chip-row">
                  {meta.languages.map((language) => (
                    <button
                      type="button"
                      key={language}
                      className="tag"
                      aria-pressed={form.languagesOfInterest.includes(language)}
                      onClick={() => toggle('languagesOfInterest', language)}
                    >
                      {language}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </div>

          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save label profile'}
            </button>
            <span className="field-hint" style={{ margin: 0 }}>
              Changing the label name or website requires re-verification.
            </span>
          </div>
        </form>

        <aside className="stack">
          <div className="panel">
            <div className="panel-header">
              <h3 className="mono-label" style={{ margin: 0 }}>
                Verification
              </h3>
              {profile.verified ? <Badge tone="success">verified</Badge> : <Badge tone="warning">pending</Badge>}
            </div>
            <div className="panel-body">
              <p className="text-sm text-muted">
                {profile.verified
                  ? 'Your label passed the platform check. Audio and proposals are unlocked.'
                  : 'Upload a document that shows you represent this label — a distributor statement, a signed roster letter, or a registration certificate.'}
              </p>
              <dl className="detail-list">
                <dt>Document</dt>
                <dd>{profile.hasVerificationDocument ? 'Uploaded' : 'Not uploaded'}</dd>
                <dt>Note</dt>
                <dd>{profile.verificationNote || '—'}</dd>
                <dt>Can listen</dt>
                <dd>{data.canListen ? 'Yes' : 'No'}</dd>
              </dl>
              <button
                type="button"
                className="btn btn-secondary btn-block mt-4"
                onClick={() => docInput.current?.click()}
                disabled={uploading}
              >
                <UploadIcon size={14} />{' '}
                {profile.hasVerificationDocument ? 'Replace document' : 'Upload verification document'}
              </button>
              <input
                ref={docInput}
                type="file"
                accept=".txt,.pdf,.doc,.docx"
                hidden
                onChange={(event) => uploadDocument(event.target.files?.[0])}
              />
              <p className="field-hint mt-2">
                PDF, DOC or TXT. Only the platform team can open this file.
              </p>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 'var(--text-lg)' }}>
              <ShieldIcon size={16} /> What verification means
            </h3>
            <p className="text-sm text-muted" style={{ marginBottom: 0 }}>
              Verification is a human check that the label exists and is represented by this account. It is
              not an endorsement, and it is re-checked whenever the label identity changes.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
