import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const make = (options) =>
  rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.rateLimitDisabled || env.nodeEnv === 'test',
    message: {
      error: {
        message: options.message || 'Too many requests. Please slow down and try again shortly.',
        code: 'RATE_LIMITED',
      },
    },
  });

/** Brute-force protection for sign-in / registration. */
export const authLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Too many authentication attempts. Try again in a few minutes.',
});

/** Discourages upload spam. */
export const uploadLimiter = make({ windowMs: 60 * 60 * 1000, limit: 60 });

export const generalLimiter = make({ windowMs: 60 * 1000, limit: 300 });

export const messageLimiter = make({
  windowMs: 60 * 1000,
  limit: 40,
  message: 'You are sending messages too quickly.',
});

export default generalLimiter;
