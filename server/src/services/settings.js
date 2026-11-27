import PlatformSetting, { DEFAULT_SETTINGS } from '../models/PlatformSetting.js';
import { recordAudit } from './audit.js';

let cache = null;
let cachedAt = 0;
const TTL_MS = 15_000;

export async function getSettings({ force = false } = {}) {
  if (!force && cache && Date.now() - cachedAt < TTL_MS) return cache;
  const docs = await PlatformSetting.find({}).lean();
  const merged = { ...DEFAULT_SETTINGS };
  for (const doc of docs) merged[doc.key] = doc.value;
  cache = merged;
  cachedAt = Date.now();
  return merged;
}

export async function getSetting(key) {
  const settings = await getSettings();
  return settings[key];
}

export async function updateSettings(patch, req) {
  const keys = Object.keys(patch);
  await Promise.all(
    keys.map((key) =>
      PlatformSetting.findOneAndUpdate(
        { key },
        { $set: { value: patch[key], updatedBy: req.user?._id ?? null } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ),
    ),
  );
  cache = null;
  cachedAt = 0;
  await recordAudit(req, {
    action: 'settings.updated',
    entityType: 'PlatformSetting',
    meta: { keys, patch },
  });
  return getSettings({ force: true });
}

export function invalidateSettingsCache() {
  cache = null;
  cachedAt = 0;
}

export default { getSettings, getSetting, updateSettings, invalidateSettingsCache };
