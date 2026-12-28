import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { unauthorized } from './httpError.js';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, tokenVersion: user.tokenVersion || 0 },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: env.jwtExpiresIn, issuer: 'artist-adda' },
  );
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'], issuer: 'artist-adda' });
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.');
  }
}

export default { signAccessToken, verifyAccessToken };
