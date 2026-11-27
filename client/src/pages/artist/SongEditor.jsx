import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { AudioPlayer } from '../../components/AudioPlayer.jsx';
import {
  Badge,
  ErrorState,
  Field,
  Loading,
  Select,
  StatusBadge,
  TextArea,
  TextInput,
} from '../../components/ui.jsx';
import { CheckIcon, UploadIcon } from '../../components/Icons.jsx';
import { formatDate } from '../../lib/format.js';

const DECLARATION_TEXT = [
  'I declare that this recording and the underlying composition are my original work, or that I hold',
  'all rights and clearances necessary to submit them to Artist Adda. I understand that submitting a',
  'song does not transfer ownership of my copyright to Artist Adda or to any label. Any licence,',
  'distribution or publishing arrangement is only created through a separate written agreement I',
  'explicitly accept.',
].join(' ');

async function readDuration(file) {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      audio.src = url;
    } catch {
      resolve(0);
    }
  });
}

export default function SongEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const coverInput = useRef(null);
  const lyricsInput = useRef(null);

  const [song, setSong] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [meta, setMeta] = useState({ genres: [], languages: [], categories: [] });
  const [form, setForm] = useState(null);
  const [declaration, setDeclaration] = useState({ isOriginal: false, ownsRights: false, containsSamples: false, sampleDetails: '', accept: false });
  const [submissionForm, setSubmissionForm] = useState({ category: 'Single', visibility: 'labels_only', pitch: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null);
  const [version, setVersion] = useState('demo');

  const load = async () => {
    try {
      const [songRes, metaRes] = await Promise.all([api.get(`/songs/${id}`), api.get('/discover/meta')]);
      setSong(songRes.song);
      setSubmission(songRes.submission || null);
      setMeta({ genres: metaRes.genres, languages: metaRes.languages, categories: metaRes.categories });
      setForm({
        title: songRes.song.title,
        description: songRes.song.description || '',
        genre: songRes.song.genre,
        language: songRes.song.language,
        lyricsText: songRes.song.lyricsText || '',
        composer: songRes.song.credits?.composer || '',
        lyricist: songRes.song.credits?.lyricist || '',
        producer: songRes.song.credits?.producer || '',
        mixingEngineer: songRes.song.credits?.mixingEngineer || '',
        masteringEngineer: songRes.song.credits?.masteringEngineer || '',
      });
      setDeclaration({
        isOriginal: songRes.song.copyright?.isOriginal || false,
        ownsRights: songRes.song.copyright?.ownsRights || false,
        containsSamples: songRes.song.copyright?.containsSamples || false,
        sampleDetails: songRes.song.copyright?.sampleDetails || '',
        accept: false,
      });
      if (!songRes.song.audio?.demo?.available && songRes.song.audio?.final?.available) setVersion('final');
      else setVersion('demo');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const saveMetadata = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await api.patch(`/songs/${id}`, {
        title: form.title,
        description: form.description,
        genre: form.genre,
        language: form.language,
        lyricsText: form.lyricsText,
        credits: {
          composer: form.composer,
          lyricist: form.lyricist,
          producer: form.producer,
          mixingEngineer: form.mixingEngineer,
          masteringEngineer: form.masteringEngineer,
        },
      });
      setSong(response.song);
      toast.success('Song details saved');
    } catch (requestError) {
      toast.error('Could not save', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const uploadAudio = async (kind, file) => {
    if (!file) return;
    setUploading(kind);
    try {
      const duration = await readDuration(file);
      const body = new FormData();
      body.append('audio', file);
      if (duration) body.append('durationSec', String(Math.round(duration)));
      const response = await api.upload(`/songs/${id}/audio/${kind}`, body);
      setSong((current) => ({ ...current, audio: response.audio }));
      setVersion(kind);
      toast.success(kind === 'demo' ? 'Demo uploaded' : 'Final master uploaded');
    } catch (requestError) {
      toast.error('Upload failed', requestError.message);
    } finally {
      setUploading(null);
    }
  };

  const uploadImage = async (file) => {
    if (!file) return;
    setUploading('cover');
    try {
      const body = new FormData();
      body.append('image', file);
      const response = await api.upload(`/songs/${id}/cover`, body);
      setSong((current) => ({ ...current, coverUrl: response.coverUrl }));
      toast.success('Cover art updated');
    } catch (requestError) {
      toast.error('Upload failed', requestError.message);
    } finally {
      setUploading(null);
    }
  };

  const uploadLyricsFile = async (file) => {
    if (!file) return;
    setUploading('lyrics');
    try {
      const body = new FormData();
      body.append('lyrics', file);
      await api.upload(`/songs/${id}/lyrics`, body);
      const response = await api.get(`/songs/${id}`);
      setSong(response.song);
      toast.success('Lyrics file attached');
    } catch (requestError) {
      toast.error('Upload failed', requestError.message);
    } finally {
      setUploading(null);
    }
  };

  const saveDeclaration = async () => {
    if (!declaration.isOriginal || !declaration.ownsRights || !declaration.accept) {
      toast.error('Declaration incomplete', 'Confirm originality, rights ownership and accept the declaration.');
      return;
    }
    setBusy(true);
    try {
      const response = await api.patch(`/songs/${id}`, {
        copyright: {
          isOriginal: declaration.isOriginal,
          ownsRights: declaration.ownsRights,
          containsSamples: declaration.containsSamples,
          sampleDetails: declaration.sampleDetails,
          acceptDeclaration: true,
        },
      });
      setSong(response.song);
      toast.success('Declaration signed', `Version ${response.song.copyright.declarationVersion} recorded.`);
    } catch (requestError) {
      toast.error('Could not sign declaration', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await api.post('/submissions', {
        songId: id,
        category: submissionForm.category,
        visibility: submissionForm.visibility,
        pitch: submissionForm.pitch,
      });
      setSubmission({ id: response.submission.id, status: response.submission.status });
      toast.success('Submitted', 'Verified labels can now review this song.');
      navigate(`/artist/submissions/${response.submission.id}`);
    } catch (requestError) {
      toast.error('Could not submit', requestError.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={4} label="Loading song" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} />
        <Link to="/artist" className="btn btn-secondary mt-4">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const hasAudio = song.audio?.demo?.available || song.audio?.final?.available;
  const declared = song.copyright?.complete;
  const readyToSubmit = hasAudio && declared && !submission;

  return (
    <div className="container" style={{ maxWidth: 980 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Song workspace</span>
          <h1>{song.title}</h1>
          <div className="row row-tight mt-2">
            <span className="tag">{song.genre}</span>
            <span className="tag">{song.language}</span>
            {song.durationSec ? <span className="tag">{Math.floor(song.durationSec / 60)}:{String(Math.round(song.durationSec % 60)).padStart(2, '0')}</span> : null}
            {submission ? <StatusBadge status={submission.status} /> : <Badge tone="warning">Draft</Badge>}
          </div>
        </div>
        <div className="page-head-actions">
          {submission ? (
            <Link to={`/artist/submissions/${submission.id}`} className="btn btn-primary">
              Open submission
            </Link>
          ) : null}
          <Link to="/artist" className="btn btn-secondary">
            Dashboard
          </Link>
        </div>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                01 — Audio
              </h2>
              {hasAudio ? <Badge tone="success" plain><CheckIcon /> audio ready</Badge> : <Badge tone="warning">missing</Badge>}
            </div>
            <div className="panel-body">
              {hasAudio ? (
                <>
                  <div className="row row-tight mb-4">
                    {song.audio?.demo?.available ? (
                      <button
                        type="button"
                        className="tag"
                        aria-pressed={version === 'demo'}
                        onClick={() => setVersion('demo')}
                      >
                        Demo · {formatDate(song.audio.demo.uploadedAt)}
                      </button>
                    ) : null}
                    {song.audio?.final?.available ? (
                      <button
                        type="button"
                        className="tag"
                        aria-pressed={version === 'final'}
                        onClick={() => setVersion('final')}
                      >
                        Final master · {formatDate(song.audio.final.uploadedAt)}
                      </button>
                    ) : null}
                  </div>
                  <AudioPlayer songId={song.id} kind={version} title={song.title} />
                </>
              ) : (
                <p className="field-hint">Upload at least one audio file. WAV, MP3, M4A, FLAC or OGG up to 40MB.</p>
              )}

              <div className="grid grid-2 mt-6">
                <div>
                  <span className="field-label">Demo</span>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <UploadIcon size={14} />
                    {uploading === 'demo' ? 'Uploading…' : song.audio?.demo?.available ? 'Replace demo' : 'Upload demo'}
                    <input
                      type="file"
                      accept="audio/*"
                      hidden
                      onChange={(event) => uploadAudio('demo', event.target.files?.[0])}
                    />
                  </label>
                  {song.audio?.demo?.available ? (
                    <p className="field-hint mt-2">{song.audio.demo.originalName}</p>
                  ) : null}
                </div>
                <div>
                  <span className="field-label">Final master</span>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <UploadIcon size={14} />
                    {uploading === 'final' ? 'Uploading…' : song.audio?.final?.available ? 'Replace master' : 'Upload master'}
                    <input
                      type="file"
                      accept="audio/*"
                      hidden
                      onChange={(event) => uploadAudio('final', event.target.files?.[0])}
                    />
                  </label>
                  {song.audio?.final?.available ? (
                    <p className="field-hint mt-2">{song.audio.final.originalName}</p>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          <form className="panel" onSubmit={saveMetadata}>
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                02 — Details &amp; credits
              </h2>
              {submission ? <span className="field-hint">Locked declaration while under review</span> : null}
            </div>
            <div className="panel-body">
              <Field label="Title" htmlFor="title">
                <TextInput
                  id="title"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  required
                />
              </Field>
              <div className="grid grid-2">
                <Field label="Genre" htmlFor="genre">
                  <Select
                    id="genre"
                    value={form.genre}
                    onChange={(event) => setForm({ ...form, genre: event.target.value })}
                  >
                    {meta.genres.map((genre) => (
                      <option key={genre} value={genre}>
                        {genre}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Language" htmlFor="language">
                  <Select
                    id="language"
                    value={form.language}
                    onChange={(event) => setForm({ ...form, language: event.target.value })}
                  >
                    {meta.languages.map((language) => (
                      <option key={language} value={language}>
                        {language}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Description" htmlFor="description" optional>
                <TextArea
                  id="description"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </Field>
              <div className="grid grid-2">
                <Field label="Composer" htmlFor="composer">
                  <TextInput
                    id="composer"
                    value={form.composer}
                    onChange={(event) => setForm({ ...form, composer: event.target.value })}
                  />
                </Field>
                <Field label="Lyricist" htmlFor="lyricist">
                  <TextInput
                    id="lyricist"
                    value={form.lyricist}
                    onChange={(event) => setForm({ ...form, lyricist: event.target.value })}
                  />
                </Field>
                <Field label="Producer" htmlFor="producer">
                  <TextInput
                    id="producer"
                    value={form.producer}
                    onChange={(event) => setForm({ ...form, producer: event.target.value })}
                  />
                </Field>
                <Field label="Mixing engineer" htmlFor="mixingEngineer">
                  <TextInput
                    id="mixingEngineer"
                    value={form.mixingEngineer}
                    onChange={(event) => setForm({ ...form, mixingEngineer: event.target.value })}
                  />
                </Field>
                <Field label="Mastering engineer" htmlFor="masteringEngineer">
                  <TextInput
                    id="masteringEngineer"
                    value={form.masteringEngineer}
                    onChange={(event) => setForm({ ...form, masteringEngineer: event.target.value })}
                  />
                </Field>
              </div>
              <Field label="Lyrics" htmlFor="lyricsText" optional>
                <TextArea
                  id="lyricsText"
                  value={form.lyricsText}
                  onChange={(event) => setForm({ ...form, lyricsText: event.target.value })}
                  style={{ minHeight: 120 }}
                />
              </Field>
              <div className="row">
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Save details
                </button>
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <UploadIcon size={14} />
                  {uploading === 'lyrics' ? 'Uploading…' : song.lyricsFileUrl ? 'Replace lyrics file' : 'Attach lyrics file'}
                  <input
                    type="file"
                    accept=".txt,.pdf,.doc,.docx"
                    hidden
                    onChange={(event) => uploadLyricsFile(event.target.files?.[0])}
                  />
                </label>
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <UploadIcon size={14} />
                  {uploading === 'cover' ? 'Uploading…' : song.coverUrl ? 'Replace cover' : 'Add cover art'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(event) => uploadImage(event.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          </form>

          <section className="panel">
            <div className="panel-header">
              <h2 className="mono-label" style={{ margin: 0 }}>
                03 — Rights declaration
              </h2>
              {declared ? (
                <Badge tone="success" plain>
                  <CheckIcon /> signed {formatDate(song.copyright.declarationAcceptedAt)}
                </Badge>
              ) : (
                <Badge tone="warning">required</Badge>
              )}
            </div>
            <div className="panel-body">
              <p className="text-sm text-muted" style={{ borderLeft: '2px solid var(--accent-line)', paddingLeft: 'var(--space-4)' }}>
                {DECLARATION_TEXT}
              </p>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={declaration.isOriginal}
                  disabled={Boolean(submission) || Boolean(declared)}
                  onChange={(event) => setDeclaration({ ...declaration, isOriginal: event.target.checked })}
                />
                <span>This recording and composition are original work, or fully cleared by me.</span>
              </label>
              <label className="checkbox-row mt-4">
                <input
                  type="checkbox"
                  checked={declaration.ownsRights}
                  disabled={Boolean(submission) || Boolean(declared)}
                  onChange={(event) => setDeclaration({ ...declaration, ownsRights: event.target.checked })}
                />
                <span>I own or control the rights needed to license this work.</span>
              </label>
              <label className="checkbox-row mt-4">
                <input
                  type="checkbox"
                  checked={declaration.containsSamples}
                  disabled={Boolean(submission) || Boolean(declared)}
                  onChange={(event) => setDeclaration({ ...declaration, containsSamples: event.target.checked })}
                />
                <span>This recording contains samples or interpolations.</span>
              </label>
              {declaration.containsSamples ? (
                <div className="mt-4">
                  <Field label="Sample details" htmlFor="sampleDetails" hint="Title, artist and clearance status for each sample.">
                    <TextArea
                      id="sampleDetails"
                      value={declaration.sampleDetails}
                      disabled={Boolean(submission) || Boolean(declared)}
                      onChange={(event) => setDeclaration({ ...declaration, sampleDetails: event.target.value })}
                    />
                  </Field>
                </div>
              ) : null}
              {!declared ? (
                <>
                  <label className="checkbox-row mt-4">
                    <input
                      type="checkbox"
                      checked={declaration.accept}
                      onChange={(event) => setDeclaration({ ...declaration, accept: event.target.checked })}
                    />
                    <span>I have read and accept the declaration above, and understand that ownership is not transferred.</span>
                  </label>
                  <button type="button" className="btn btn-primary mt-4" onClick={saveDeclaration} disabled={busy}>
                    Sign declaration
                  </button>
                </>
              ) : (
                <p className="field-hint mt-4" style={{ marginBottom: 0 }}>
                  Signed {formatDate(song.copyright.declarationAcceptedAt, { withTime: true })} · version{' '}
                  {song.copyright.declarationVersion}
                </p>
              )}
            </div>
          </section>
        </div>

        <aside className="stack">
          {submission ? (
            <div className="panel">
              <div className="panel-header">
                <h3 className="mono-label" style={{ margin: 0 }}>
                  Submission
                </h3>
                <StatusBadge status={submission.status} />
              </div>
              <div className="panel-body">
                <p className="text-sm text-muted">
                  This song is in the marketplace. Open the submission to see the full timeline and any label
                  activity.
                </p>
                <Link to={`/artist/submissions/${submission.id}`} className="btn btn-primary btn-block">
                  Open submission
                </Link>
              </div>
            </div>
          ) : (
            <form className="panel" onSubmit={submit}>
              <div className="panel-header">
                <h3 className="mono-label" style={{ margin: 0 }}>
                  04 — Submit
                </h3>
              </div>
              <div className="panel-body">
                <div className="stack-sm mb-4">
                  <span className={`badge ${hasAudio ? 'badge-success' : 'badge-warning'}`}>
                    {hasAudio ? 'Audio ready' : 'Audio missing'}
                  </span>
                  <span className={`badge ${declared ? 'badge-success' : 'badge-warning'}`}>
                    {declared ? 'Declaration signed' : 'Declaration unsigned'}
                  </span>
                </div>
                <Field label="Category" htmlFor="category">
                  <Select
                    id="category"
                    value={submissionForm.category}
                    onChange={(event) => setSubmissionForm({ ...submissionForm, category: event.target.value })}
                  >
                    {meta.categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Visibility" htmlFor="visibility" hint="Labels-only is the default. Public also lists it in the open catalogue.">
                  <Select
                    id="visibility"
                    value={submissionForm.visibility}
                    onChange={(event) => setSubmissionForm({ ...submissionForm, visibility: event.target.value })}
                  >
                    <option value="labels_only">Verified labels only</option>
                    <option value="public">Public catalogue + labels</option>
                    <option value="invite_only">Invitation only</option>
                  </Select>
                </Field>
                <Field label="Pitch" htmlFor="pitch" optional hint="Two lines on where this belongs.">
                  <TextArea
                    id="pitch"
                    value={submissionForm.pitch}
                    onChange={(event) => setSubmissionForm({ ...submissionForm, pitch: event.target.value })}
                    maxLength={2000}
                  />
                </Field>
                <button type="submit" className="btn btn-primary btn-block" disabled={!readyToSubmit || busy}>
                  {busy ? 'Submitting…' : 'Submit to label feed'}
                </button>
                {!readyToSubmit ? (
                  <p className="field-hint mt-2" style={{ marginBottom: 0 }}>
                    Audio and a signed declaration are both required.
                  </p>
                ) : null}
              </div>
            </form>
          )}

          <div className="card">
            <h3 style={{ fontSize: 'var(--text-lg)' }}>What happens next</h3>
            <ol className="text-sm text-muted" style={{ paddingLeft: '1.1rem', margin: 0, lineHeight: 1.8 }}>
              <li>Verified labels see the song in their review feed.</li>
              <li>Each label that opens it is recorded on your timeline.</li>
              <li>Interest opens a conversation and a proposal can follow.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
