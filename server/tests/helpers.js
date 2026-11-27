process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/artist_adda_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-do-not-use-outside-tests';
process.env.RATE_LIMIT_DISABLED = 'true';
process.env.UPLOAD_DIR = 'tests/.tmp/uploads';
process.env.MAIL_TRANSPORT = 'console';

import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';

const root = process.cwd();

export const state = {};

export async function bootstrap() {
  const { connectDatabase } = await import('../src/config/db.js');
  const { createApp } = await import('../src/app.js');
  const { ensureUploadDirs } = await import('../src/middleware/upload.js');

  ensureUploadDirs();
  await connectDatabase(process.env.MONGO_URI);
  await mongoose.connection.db.dropDatabase();

  // Settings rows (the app reads settings with safe defaults, but seeding keeps
  // tests closer to production behaviour).
  const PlatformSetting = (await import('../src/models/PlatformSetting.js')).default;
  const { DEFAULT_SETTINGS } = await import('../src/models/PlatformSetting.js');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await PlatformSetting.updateOne({ key }, { $set: { key, value } }, { upsert: true });
  }
  const { invalidateSettingsCache } = await import('../src/services/settings.js');
  invalidateSettingsCache();

  state.app = createApp();
  state.request = request(state.app);

  // Bootstrap admin directly — the seed script is exercised separately.
  const User = (await import('../src/models/User.js')).default;
  const admin = new User({
    name: 'Test Admin',
    email: 'admin@test.local',
    role: 'admin',
    status: 'active',
  });
  await admin.setPassword('AdminPass123');
  await admin.save();
  state.admin = admin;
  return state.app;
}

export async function teardown() {
  const { disconnectDatabase } = await import('../src/config/db.js');
  await mongoose.connection.db?.dropDatabase().catch(() => {});
  await disconnectDatabase();
  fs.rmSync(path.join(root, 'tests/.tmp'), { recursive: true, force: true });
}

export async function registerArtist(overrides = {}) {
  const payload = {
    name: 'Test Artist',
    email: `artist-${Date.now()}-${Math.random().toString(16).slice(2)}@test.local`,
    password: 'ArtistPass123',
    role: 'artist',
    stageName: 'Test Artist',
    genres: ['Indie'],
    languages: ['Hindi'],
    ...overrides,
  };
  const res = await state.request.post('/api/auth/register').send(payload);
  return { res, payload, token: res.body.token };
}

export async function registerLabel(overrides = {}) {
  const payload = {
    name: 'Test Label',
    email: `label-${Date.now()}-${Math.random().toString(16).slice(2)}@test.local`,
    password: 'LabelPass123',
    role: 'label',
    labelName: 'Test Label',
    labelType: 'independent',
    genres: ['Indie'],
    languages: ['Hindi'],
    ...overrides,
  };
  const res = await state.request.post('/api/auth/register').send(payload);
  return { res, payload, token: res.body.token };
}

export async function loginAdmin() {
  const res = await request(state.app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'AdminPass123' });
  return res.body.token;
}

export const audioBuffer = Buffer.from(
  Array.from({ length: 2048 }, (_, index) => (index * 37) % 256),
);

export const pngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

export function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

/** Create a song with audio + declaration and submit it. Returns ids. */
export async function createSubmittedSong(token, overrides = {}) {
  const marker = Math.random().toString(16).slice(2);
  const create = await state.request
    .post('/api/songs')
    .set(auth(token))
    .send({
      title: overrides.title || `Test Song ${marker}`,
      genre: overrides.genre || 'Indie',
      language: overrides.language || 'Hindi',
      description: 'A test track created by the automated suite.',
      lyricsText: 'La la la',
    });

  const songId = create.body.song.id;

  await state.request
    .post(`/api/songs/${songId}/audio/demo`)
    .set(auth(token))
    .attach('audio', audioBuffer, { filename: 'demo.mp3', contentType: 'audio/mpeg' })
    .field('durationSec', '183');

  await state.request
    .patch(`/api/songs/${songId}`)
    .set(auth(token))
    .send({
      copyright: {
        isOriginal: true,
        ownsRights: true,
        containsSamples: false,
        acceptDeclaration: true,
      },
    });

  const submitted = await state.request
    .post('/api/submissions')
    .set(auth(token))
    .send({
      songId,
      category: 'Single',
      visibility: overrides.visibility || 'labels_only',
      pitch: overrides.pitch || 'An independent indie track looking for a licensing partner.',
    });

  return { songId, submission: submitted.body.submission, submitted };
}
