import dotenv from 'dotenv';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(here, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const bool = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const int = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) {
    throw new Error('JWT_SECRET must be set in production. Refusing to start with an insecure default.');
  }
  // Development only: a per-boot random secret keeps dev usable without shipping a hardcoded key.
  jwtSecret = crypto.randomBytes(48).toString('hex');
  // eslint-disable-next-line no-console
  console.warn('[config] JWT_SECRET not set — generated an ephemeral development secret. Sessions reset on restart.');
}

export const env = {
  nodeEnv,
  isProd,
  port: int(process.env.PORT, 4000),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/artist_adda',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR || 'uploads'),
  maxAudioMb: int(process.env.MAX_AUDIO_MB, 40),
  maxImageMb: int(process.env.MAX_IMAGE_MB, 5),
  maxLyricsMb: int(process.env.MAX_LYRICS_MB, 1),
  /** Where the built SPA lives (only used when NODE_ENV=production). */
  clientDistDir: process.env.CLIENT_DIST_DIR || null,
  // Email: "console" writes to the log and the notification feed. Set MAIL_TRANSPORT=smtp
  // plus SMTP_* variables to deliver real mail.
  mailTransport: process.env.MAIL_TRANSPORT || 'console',
  mailFrom: process.env.MAIL_FROM || 'Artist Adda <no-reply@artistadda.app>',
  smtp: {
    host: process.env.SMTP_HOST,
    port: int(process.env.SMTP_PORT, 587),
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase() || null,
  adminPassword: process.env.ADMIN_PASSWORD || null,
  rateLimitDisabled: bool(process.env.RATE_LIMIT_DISABLED, false),
  demoData: bool(process.env.SEED_DEMO_DATA, false),
};

export default env;
