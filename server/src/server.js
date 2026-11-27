import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { ensureUploadDirs } from './middleware/upload.js';
import { createApp } from './app.js';

async function main() {
  ensureUploadDirs();
  await connectDatabase();
  // eslint-disable-next-line no-console
  console.log(`[db] connected to ${env.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`);

  const app = createApp();
  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[api] Artist Adda listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n[api] ${signal} received — shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[api] failed to start:', error);
  process.exit(1);
});
