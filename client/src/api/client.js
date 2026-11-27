const BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'artist-adda.token';

export class ApiError extends Error {
  constructor(status, payload) {
    const error = payload?.error || {};
    super(error.message || 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.status = status;
    this.code = error.code || 'ERROR';
    this.details = error.details || [];
  }

  fieldError(field) {
    return this.details.find((detail) => detail.field === field)?.message || null;
  }

  get isAuthError() {
    return this.status === 401;
  }
}

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — session stays in memory only */
  }
};

export const clearToken = () => setToken(null);

let onUnauthorized = null;
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

async function parse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { error: { message: text.slice(0, 200) } };
  }
}

async function request(path, { method = 'GET', body, form, signal } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${BASE}${path}`, { method, headers, body: payload, signal });
  } catch (networkError) {
    if (networkError.name === 'AbortError') throw networkError;
    throw new ApiError(0, {
      error: { message: 'Cannot reach the Artist Adda API. Check your connection.', code: 'NETWORK' },
    });
  }

  if (response.status === 204) return null;

  const data = await parse(response);
  if (!response.ok) {
    const error = new ApiError(response.status, data);
    if (response.status === 401 && onUnauthorized) onUnauthorized();
    throw error;
  }
  return data;
}

export const api = {
  get: (path, options) => request(path, options),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  del: (path, options) => request(path, { ...options, method: 'DELETE' }),
  upload: (path, form, options) => request(path, { ...options, method: 'POST', form }),

  /** Fetch a protected binary resource as an object URL (caller revokes it). */
  async blob(path) {
    const token = getToken();
    const response = await fetch(`${BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(response.status, payload);
    }
    return URL.createObjectURL(await response.blob());
  },

  /** Fetch protected audio as a blob URL; object URLs must be revoked by the caller. */
  async audioBlob(songId, kind = 'demo') {
    return api.blob(`/media/song/${songId}/${kind}`);
  },
};

export const apiBase = BASE;
export default api;
