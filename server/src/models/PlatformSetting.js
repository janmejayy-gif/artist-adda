import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    description: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  baseSchemaOptions,
);

export const PlatformSetting =
  mongoose.models.PlatformSetting || mongoose.model('PlatformSetting', platformSettingSchema);

export const DEFAULT_SETTINGS = {
  platformName: 'Artist Adda',
  tagline: 'Where independent music meets the people who sign it.',
  allowRegistrations: true,
  requireLabelVerification: true,
  allowPublicDiscovery: true,
  maxSubmissionsPerArtist: 0, // 0 = unlimited
  supportEmail: 'hello@artistadda.app',
  announcement: '',
};

export default PlatformSetting;
