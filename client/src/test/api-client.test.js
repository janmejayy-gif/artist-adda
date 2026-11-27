import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  api,
  ApiError,
  clearToken,
  getToken,
  setToken,
  setUnauthorizedHandler,
} from '../api/client.js';

/** Build a fake fetch Response from a status + body. */
function respond(status, body, { raw = false } = {}) {
  const text = raw ? String(body) : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    text: async () => text,
    json: async () => JSON.parse(text),
    blob: async () => new Blob([text], { type: 'application/json' }),
  };
}

const lastCall = () => global.fetch.mock.calls.at(-1);
const headersOf = () => lastCall()[1].headers;

beforeEach(() => {
  clearToken();
  setUnauthorizedHandler(null);
});

afterEach(() => {
  clearToken();
  setUnauthorizedHandler(null);
  vi.restoreAllMocks();
});

describe('token storage', () => {
  it('round-trips a token and clears it', () => {
    expect(getToken()).toBeNull();
    setToken('abc.def.ghi');
    expect(getToken()).toBe('abc.def.ghi');
    clearToken();
    expect(getToken()).toBeNull();
  });

  it('treats an empty token as signed out rather than storing a blank value', () => {
    setToken('something');
    setToken('');
    expect(getToken()).toBeNull();
  });
});

describe('request handling', () => {
  it('sends the bearer token and parses the JSON body', async () => {
    setToken('session-token');
    global.fetch = vi.fn(async () => respond(200, { user: { id: 'u1', role: 'artist' } }));

    const data = await api.get('/auth/me');

    expect(data.user.role).toBe('artist');
    expect(headersOf().Authorization).toBe('Bearer session-token');
  });

  it('sends no Authorization header when signed out', async () => {
    global.fetch = vi.fn(async () => respond(200, { items: [] }));

    await api.get('/discover/songs');

    expect(headersOf().Authorization).toBeUndefined();
  });

  it('serialises a JSON body and sets the content type', async () => {
    global.fetch = vi.fn(async () => respond(201, { ok: true }));

    await api.post('/reports', { reason: 'spam' });

    const [, options] = lastCall();
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({ reason: 'spam' });
  });

  it('leaves the content type unset for a multipart upload so the browser sets the boundary', async () => {
    const form = new FormData();
    form.append('audio', new Blob(['audio-bytes'], { type: 'audio/mpeg' }), 'demo.mp3');
    global.fetch = vi.fn(async () => respond(201, { audio: {} }));

    await api.upload('/songs/song-1/audio/demo', form);

    const [, options] = lastCall();
    expect(options.body).toBe(form);
    expect(options.headers['Content-Type']).toBeUndefined();
  });

  it('returns null for a 204 without parsing a body', async () => {
    global.fetch = vi.fn(async () => respond(204, ''));
    await expect(api.del('/conversations/conv-1')).resolves.toBeNull();
  });
});

describe('error surfaces', () => {
  it('turns a structured API error into an ApiError with field detail', async () => {
    global.fetch = vi.fn(async () =>
      respond(422, {
        error: {
          message: 'Please correct the highlighted fields.',
          code: 'VALIDATION_ERROR',
          details: [{ field: 'email', message: 'Already registered' }],
        },
      }),
    );

    const error = await api.post('/auth/register', {}).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Please correct the highlighted fields.');
    expect(error.fieldError('email')).toBe('Already registered');
    expect(error.fieldError('password')).toBeNull();
    expect(error.isAuthError).toBe(false);
  });

  it('flags a 401 as an auth error and falls back to a readable message', async () => {
    global.fetch = vi.fn(async () => respond(401, {}));

    const error = await api.get('/auth/me').catch((caught) => caught);

    expect(error.isAuthError).toBe(true);
    expect(error.message).toMatch(/something went wrong/i);
    expect(error.details).toEqual([]);
  });

  it('reports an unreachable API instead of throwing a raw network error', async () => {
    global.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });

    const error = await api.get('/auth/me').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('NETWORK');
    expect(error.status).toBe(0);
  });

  it('lets an aborted request keep its AbortError so callers can ignore it', async () => {
    const abort = new Error('The operation was aborted');
    abort.name = 'AbortError';
    global.fetch = vi.fn(async () => {
      throw abort;
    });

    const error = await api.get('/discover/songs').catch((caught) => caught);

    expect(error).toBe(abort);
    expect(error).not.toBeInstanceOf(ApiError);
  });

  it('survives a non-JSON error body, e.g. an HTML proxy page', async () => {
    global.fetch = vi.fn(async () => respond(502, '<html>Bad gateway</html>', { raw: true }));

    const error = await api.get('/auth/me').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toBe('<html>Bad gateway</html>');
  });
});

describe('session expiry handling', () => {
  it('fires the unauthorized handler on a 401 so the app can sign out', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    global.fetch = vi.fn(async () => respond(401, { error: { message: 'Session expired' } }));

    await api.get('/auth/me').catch(() => {});

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not fire it for a permission failure or a server error', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    global.fetch = vi.fn(async () => respond(403, { error: { message: 'Not allowed' } }));
    await api.get('/admin/stats').catch(() => {});

    global.fetch = vi.fn(async () => respond(500, { error: { message: 'Boom' } }));
    await api.get('/admin/stats').catch(() => {});

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('protected binaries', () => {
  it('fetches audio as an object URL with the bearer token', async () => {
    setToken('session-token');
    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      blob: async () => new Blob(['audio'], { type: 'audio/mpeg' }),
    }));

    const url = await api.audioBlob('song-1', 'demo');

    expect(url).toBe('blob:mock');
    const [path, options] = lastCall();
    expect(path).toBe('/api/media/song/song-1/demo');
    expect(options.headers.Authorization).toBe('Bearer session-token');
  });

  it('refuses to hand back a URL when the audio is not permitted', async () => {
    setToken('session-token');
    global.fetch = vi.fn(async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: 'Audio is only available to verified labels.' } }),
    }));

    const error = await api.audioBlob('song-1', 'demo').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(403);
    expect(error.message).toMatch(/verified labels/i);
  });
});
