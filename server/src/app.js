import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import env from './config/env.js';
import { isDatabaseConnected } from './config/db.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { rejectUnsafeKeys } from './middleware/sanitize.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import artistRoutes from './routes/artists.js';
import labelRoutes from './routes/labels.js';
import songRoutes from './routes/songs.js';
import submissionRoutes from './routes/submissions.js';
import proposalRoutes from './routes/proposals.js';
import agreementRoutes from './routes/agreements.js';
import conversationRoutes from './routes/conversations.js';
import notificationRoutes from './routes/notifications.js';
import mediaRoutes from './routes/media.js';
import discoverRoutes from './routes/discover.js';
import adminRoutes from './routes/admin.js';
import analyticsRoutes from './routes/analytics.js';
import reportRoutes from './routes/reports.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts: env.isProd ? { maxAge: 15552000, includeSubDomains: true } : false,
      contentSecurityPolicy: env.isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com'],
              imgSrc: ["'self'", 'data:', 'blob:'],
              mediaSrc: ["'self'", 'blob:'],
              connectSrc: ["'self'", ...env.clientOrigins],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
    }),
  );

  const allowOrigin = (origin) => {
    if (!origin) return true; // same-origin / curl / server-to-server
    if (env.clientOrigins.includes(origin)) return true;
    if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
    return false;
  };

  app.use(
    cors({
      origin(origin, callback) {
        callback(null, allowOrigin(origin));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(rejectUnsafeKeys);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      env: env.nodeEnv,
      database: isDatabaseConnected() ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', generalLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/artists', artistRoutes);
  app.use('/api/labels', labelRoutes);
  app.use('/api/songs', songRoutes);
  app.use('/api/submissions', submissionRoutes);
  app.use('/api/proposals', proposalRoutes);
  app.use('/api/agreements', agreementRoutes);
  app.use('/api/conversations', conversationRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api/discover', discoverRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve the built SPA when it exists so one process can host the whole app.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = env.clientDistDir || path.resolve(here, '../../client/dist');
  if (env.isProd) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api).*/, (_req, res, next) => {
      res.sendFile(path.join(clientDist, 'index.html'), (error) => {
        if (error) next();
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
