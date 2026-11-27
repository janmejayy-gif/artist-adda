import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { AdminTabs } from '../../components/AdminTabs.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ErrorState, Field, Loading, TextArea, TextInput } from '../../components/ui.jsx';

export default function AdminSettings() {
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((response) => {
        setSettings(response.settings);
        setForm({
          platformName: response.settings.platformName || '',
          tagline: response.settings.tagline || '',
          supportEmail: response.settings.supportEmail || '',
          announcement: response.settings.announcement || '',
          maxSubmissionsPerArtist: response.settings.maxSubmissionsPerArtist ?? 0,
          allowRegistrations: Boolean(response.settings.allowRegistrations),
          allowPublicDiscovery: Boolean(response.settings.allowPublicDiscovery),
          requireLabelVerification: Boolean(response.settings.requireLabelVerification),
        });
      })
      .catch(setError);
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await api.patch('/admin/settings', {
        ...form,
        maxSubmissionsPerArtist: Number(form.maxSubmissionsPerArtist),
      });
      setSettings(response.settings);
      toast.success('Settings saved', 'Changes apply immediately across the platform.');
    } catch (requestError) {
      setError(requestError);
      toast.error('Could not save settings', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  if (error && !form) {
    return (
      <div className="container section">
        <ErrorState error={error} />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="container section">
        <Loading rows={3} label="Loading settings" />
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Platform settings</span>
          <h1>Operating rules</h1>
          <p>These values are read by the API on every request — a change takes effect immediately.</p>
        </div>
      </div>

      <AdminTabs />

      <form onSubmit={save} style={{ maxWidth: 720 }}>
        <div className="panel mb-6">
          <div className="panel-body">
            <Field label="Platform name" htmlFor="platformName">
              <TextInput
                id="platformName"
                value={form.platformName}
                onChange={(event) => setForm({ ...form, platformName: event.target.value })}
              />
            </Field>
            <Field label="Tagline" htmlFor="tagline">
              <TextInput
                id="tagline"
                value={form.tagline}
                onChange={(event) => setForm({ ...form, tagline: event.target.value })}
              />
            </Field>
            <Field label="Support email" htmlFor="supportEmail">
              <TextInput
                id="supportEmail"
                type="email"
                value={form.supportEmail}
                onChange={(event) => setForm({ ...form, supportEmail: event.target.value })}
              />
            </Field>
            <Field
              label="Announcement banner"
              htmlFor="announcement"
              hint="Shown on the landing page. Leave empty to hide the banner."
            >
              <TextArea
                id="announcement"
                value={form.announcement}
                onChange={(event) => setForm({ ...form, announcement: event.target.value })}
                maxLength={500}
              />
            </Field>
            <Field
              label="Open submissions per artist"
              htmlFor="maxSubmissionsPerArtist"
              hint="0 means unlimited. A cap forces artists to close old submissions first."
            >
              <TextInput
                id="maxSubmissionsPerArtist"
                type="number"
                min="0"
                max="1000"
                value={form.maxSubmissionsPerArtist}
                onChange={(event) => setForm({ ...form, maxSubmissionsPerArtist: event.target.value })}
              />
            </Field>
          </div>
        </div>

        <div className="panel mb-6">
          <div className="panel-header">
            <h2 className="mono-label" style={{ margin: 0 }}>
              Switches
            </h2>
          </div>
          <div className="panel-body stack">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.allowRegistrations}
                onChange={(event) => setForm({ ...form, allowRegistrations: event.target.checked })}
              />
              <span>
                <strong>Allow new registrations.</strong> Turning this off stops both artist and label
                signups without affecting existing accounts.
              </span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.requireLabelVerification}
                onChange={(event) => setForm({ ...form, requireLabelVerification: event.target.checked })}
              />
              <span>
                <strong>Require label verification.</strong> When off, every label can listen and propose.
                Leave this on for production.
              </span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.allowPublicDiscovery}
                onChange={(event) => setForm({ ...form, allowPublicDiscovery: event.target.checked })}
              />
              <span>
                <strong>Allow public discovery.</strong> Controls the public catalogue and label directory.
              </span>
            </label>
          </div>
        </div>

        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
          <span className="field-hint" style={{ margin: 0 }}>
            Every change is written to the audit log with your account attached.
          </span>
        </div>
      </form>
    </div>
  );
}
