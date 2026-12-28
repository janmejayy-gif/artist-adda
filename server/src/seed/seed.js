/**
 * Idempotent seed.
 *
 * Creates (only if missing):
 *  - the bootstrap admin account
 *  - the default platform settings
 *
 * Demo artist/label accounts are created ONLY when SEED_DEMO_DATA=true, and
 * they are clearly labelled as demo accounts so they can never be mistaken for
 * real platform members.
 */
import crypto from 'node:crypto';
import env from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ensureUploadDirs } from '../middleware/upload.js';
import User from '../models/User.js';
import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import PlatformSetting, { DEFAULT_SETTINGS } from '../models/PlatformSetting.js';
import FeaturedArtist from '../models/FeaturedArtist.js';
import { ROLES, USER_STATUS } from '../config/constants.js';
import { invalidateSettingsCache } from '../services/settings.js';

async function ensureSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await PlatformSetting.updateOne(
      { key },
      { $setOnInsert: { key, value }, $set: {} },
      { upsert: true },
    );
  }
  invalidateSettingsCache();
  console.log(`[seed] platform settings ready (${Object.keys(DEFAULT_SETTINGS).length} keys)`);
}

async function ensureAdmin() {
  const email = (env.adminEmail || 'admin@artistadda.test').toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`[seed] admin already exists: ${email}`);
    return existing;
  }

  const password = env.adminPassword || `Adda-${crypto.randomBytes(6).toString('hex')}`;
  const admin = new User({ name: 'Platform Admin', email, role: ROLES.ADMIN, status: USER_STATUS.ACTIVE });
  await admin.setPassword(password);
  await admin.save();

  console.log(`[seed] admin created: ${email}`);
  if (!env.adminPassword) {
    console.log(`[seed] generated admin password (shown once): ${password}`);
  }
  return admin;
}

async function ensureDemoData() {
  if (!env.demoData) {
    console.log('[seed] demo data disabled (set SEED_DEMO_DATA=true to create labelled demo accounts)');
    return;
  }

  const artistEmail = 'demo.artist@artistadda.test';
  let artistUser = await User.findOne({ email: artistEmail });
  if (!artistUser) {
    artistUser = new User({
      name: 'Demo Artist',
      email: artistEmail,
      role: ROLES.ARTIST,
      status: USER_STATUS.ACTIVE,
    });
    await artistUser.setPassword('DemoArtist123');
    await artistUser.save();
    await ArtistProfile.create({
      user: artistUser._id,
      stageName: 'Demo Artist (sample account)',
      bio: 'This is a clearly labelled demo account created by the seed script for local exploration. It is not a real artist.',
      genres: ['Indie', 'Folk'],
      languages: ['Hindi', 'English'],
      city: 'Mumbai',
      country: 'India',
      socials: { instagram: 'https://instagram.com' },
    });
    console.log('[seed] demo artist created: demo.artist@artistadda.test / DemoArtist123');
  }

  const labelEmail = 'demo.label@artistadda.test';
  let labelUser = await User.findOne({ email: labelEmail });
  if (!labelUser) {
    labelUser = new User({
      name: 'Demo Label',
      email: labelEmail,
      role: ROLES.LABEL,
      status: USER_STATUS.ACTIVE,
    });
    await labelUser.setPassword('DemoLabel123');
    await labelUser.save();
    await LabelProfile.create({
      user: labelUser._id,
      labelName: 'Demo Label (sample account)',
      about: 'A clearly labelled demo label account for local testing. Not a real label.',
      labelType: 'independent',
      genresOfInterest: ['Indie', 'Pop'],
      languagesOfInterest: ['Hindi', 'English'],
      location: 'Bengaluru',
      contactEmail: labelEmail,
      verified: true,
      verifiedAt: new Date(),
    });
    console.log('[seed] demo label created: demo.label@artistadda.test / DemoLabel123 (verified)');
  }
}

async function ensureFeaturedArtists() {
  // Curated editorial entries carried over from the project's own artist sheet.
  // Names and role descriptions are preserved verbatim; nothing else is invented.
  const entries = [
    {
      name: 'Madhur Sharma',
      role: 'Singer-Songwriter',
      avatarUrl: '/images/featured/madhur-sharma.webp',
      order: 0,
      isPlaceholder: false,
    },
    {
      name: 'Janmejay Tiwari',
      role: 'Producer & Director',
      avatarUrl: '/images/featured/janmejay-tiwari.jpg',
      order: 1,
      isPlaceholder: false,
    },
    {
      name: 'Next Big Sound',
      role: 'Multi-Genre Creator',
      note: 'Open slot reserved for the next curated artist.',
      avatarUrl: '/images/featured/next-big-sound.jpg',
      order: 2,
      isPlaceholder: true,
    },
  ];

  for (const entry of entries) {
    const { avatarUrl, ...rest } = entry;
    await FeaturedArtist.updateOne(
      { name: entry.name },
      { $setOnInsert: rest, $set: { avatarUrl } },
      { upsert: true },
    );
  }
  console.log(`[seed] featured artists ready (${entries.length})`);
}

async function run() {
  ensureUploadDirs();
  await connectDatabase();
  await ensureSettings();
  await ensureAdmin();
  await ensureFeaturedArtists();
  await ensureDemoData();
  await disconnectDatabase();
  console.log('[seed] done');
}

run().catch(async (error) => {
  console.error('[seed] failed:', error);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
