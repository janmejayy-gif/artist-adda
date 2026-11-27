import User from '../models/User.js';
import { USER_STATUS } from '../config/constants.js';
import { verifyAccessToken } from '../utils/token.js';
import { forbidden, unauthorized } from '../utils/httpError.js';

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (req.cookies?.access_token) return req.cookies.access_token;
  return null;
}

async function resolveUser(token) {
  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub);
  if (!user) throw unauthorized('Your account could not be found.');
  if (user.status === USER_STATUS.SUSPENDED) {
    throw forbidden(user.suspendedReason || 'This account is suspended. Contact support.');
  }
  if ((user.tokenVersion || 0) !== (payload.tokenVersion || 0)) {
    throw unauthorized('Your session is no longer valid. Please sign in again.');
  }
  return user;
}

/** Hard requirement: 401 when there is no valid session. */
export async function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw unauthorized();
    req.user = await resolveUser(token);
    next();
  } catch (error) {
    next(error);
  }
}

/** Soft: attaches req.user when a token is present, otherwise continues anonymously. */
export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    req.user = await resolveUser(token);
    return next();
  } catch {
    // An invalid token on a public route is treated as "not signed in".
    return next();
  }
}

/** Role gate — must run after authenticate. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden(`This action is restricted to ${roles.join(', ')} accounts.`));
    }
    return next();
  };
}

export const requireAdmin = requireRole('admin');
export default authenticate;
