import { HttpError } from '../utils/httpError.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function hasUnsafeKey(value) {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasUnsafeKey);

  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
      return true;
    }
    if (hasUnsafeKey(value[key])) return true;
  }
  return false;
}

/** Reject requests carrying MongoDB operators or prototype-pollution keys. */
export function rejectUnsafeKeys(req, _res, next) {
  if (hasUnsafeKey(req.body) || hasUnsafeKey(req.query) || hasUnsafeKey(req.params)) {
    return next(
      new HttpError(400, 'Request contains disallowed parameter keys.', {
        code: 'UNSAFE_INPUT',
      }),
    );
  }
  return next();
}

export default rejectUnsafeKeys;
