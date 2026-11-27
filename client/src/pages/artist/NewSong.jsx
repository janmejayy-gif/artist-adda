import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { ErrorState, Field, Select, TextArea, TextInput } from '../../components/ui.jsx';
import { ArrowRightIcon, MusicIcon } from '../../components/Icons.jsx';

export default function NewSong() {
  const navigate = useNavigate();
  const toast = useToast();
  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [form, setForm] = useState({
    title: '',
    description: '',
    genre: '',
    language: '',
    lyricsText: '',
    composer: '',
    lyricist: '',
    producer: '',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/discover/meta')
      .then((data) => {
        setMeta({ genres: data.genres || [], languages: data.languages || [] });
        setForm((current) => ({
          ...current,
          genre: current.genre || data.genres?.[0] || '',
          language: current.language || data.languages?.[0] || '',
        }));
      })
      .catch(() => {});
  }, []);

  const onSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await api.post('/songs', {
        title: form.title,
        description: form.description,
        genre: form.genre,
        language: form.language,
        lyricsText: form.lyricsText,
        credits: {
          composer: form.composer,
          lyricist: form.lyricist,
          producer: form.producer,
        },
      });
      toast.success('Song registered', 'Now add audio and sign the declaration.');
      navigate(`/artist/songs/${response.song.id}`);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 820 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">New song</span>
          <h1>Register the work</h1>
          <p>
            Metadata only — nothing is shared yet. Audio, credits and the rights declaration are added on
            the next screen.
          </p>
        </div>
      </div>

      {error ? <ErrorState error={error} /> : null}

      <form onSubmit={onSubmit}>
        <div className="panel mb-6">
          <div className="panel-body">
            <Field label="Song title" htmlFor="title" error={error?.fieldError('title')}>
              <TextInput
                id="title"
                required
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="e.g. Monsoon Letters"
              />
            </Field>
            <div className="grid grid-2">
              <Field label="Genre" htmlFor="genre" error={error?.fieldError('genre')}>
                <Select
                  id="genre"
                  value={form.genre}
                  onChange={(event) => setForm({ ...form, genre: event.target.value })}
                  required
                >
                  {meta.genres.map((genre) => (
                    <option key={genre} value={genre}>
                      {genre}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Language" htmlFor="language" error={error?.fieldError('language')}>
                <Select
                  id="language"
                  value={form.language}
                  onChange={(event) => setForm({ ...form, language: event.target.value })}
                  required
                >
                  {meta.languages.map((language) => (
                    <option key={language} value={language}>
                      {language}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field
              label="Description"
              htmlFor="description"
              optional
              hint="The story of the song — what it is, where it came from, how it should be used."
            >
              <TextArea
                id="description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                maxLength={2000}
              />
            </Field>
            <Field label="Lyrics" htmlFor="lyricsText" optional hint="Plain text. You can also upload a file later.">
              <TextArea
                id="lyricsText"
                value={form.lyricsText}
                onChange={(event) => setForm({ ...form, lyricsText: event.target.value })}
                style={{ minHeight: 140 }}
              />
            </Field>
          </div>
        </div>

        <div className="panel mb-6">
          <div className="panel-header">
            <h2 className="mono-label" style={{ margin: 0 }}>
              Primary credits
            </h2>
            <span className="field-hint">You can add collaborators next.</span>
          </div>
          <div className="panel-body">
            <div className="grid grid-3">
              <Field label="Composer" htmlFor="composer" optional>
                <TextInput
                  id="composer"
                  value={form.composer}
                  onChange={(event) => setForm({ ...form, composer: event.target.value })}
                />
              </Field>
              <Field label="Lyricist" htmlFor="lyricist" optional>
                <TextInput
                  id="lyricist"
                  value={form.lyricist}
                  onChange={(event) => setForm({ ...form, lyricist: event.target.value })}
                />
              </Field>
              <Field label="Producer" htmlFor="producer" optional>
                <TextInput
                  id="producer"
                  value={form.producer}
                  onChange={(event) => setForm({ ...form, producer: event.target.value })}
                />
              </Field>
            </div>
          </div>
        </div>

        <div className="row">
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !form.genre || !form.language}>
            <MusicIcon /> {busy ? 'Creating…' : 'Create song'}
          </button>
          <span className="field-hint" style={{ margin: 0 }}>
            You will upload audio and sign the declaration next.
          </span>
        </div>
      </form>
    </div>
  );
}
