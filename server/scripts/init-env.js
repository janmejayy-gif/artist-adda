import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '../.env');

if (fs.existsSync(target)) {
  console.log('[init-env] server/.env already exists — leaving it untouched.');
  process.exit(0);
}

const secret = crypto.randomBytes(48).toString('hex');
const password = `Adda-${crypto.randomBytes(6).toString('hex')}`;

fs.writeFileSync(
  target,
  `# Local development environment — generated ${new Date().toISOString()}
NODE_ENV=development
PORT=4000
MONGO_URI=mongodb://127.0.0.1:27017/artist_adda
JWT_SECRET=${secret}
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
UPLOAD_DIR=uploads
MAX_AUDIO_MB=40
MAX_IMAGE_MB=5
MAX_LYRICS_MB=1
MAIL_TRANSPORT=console
MAIL_FROM="Artist Adda <no-reply@artistadda.app>"
ADMIN_EMAIL=admin@artistadda.test
ADMIN_PASSWORD=${password}
SEED_DEMO_DATA=false
RATE_LIMIT_DISABLED=false
`,
);

console.log(`[init-env] wrote ${path.relative(process.cwd(), target)}`);
console.log(`[init-env] bootstrap admin password: ${password}`);
