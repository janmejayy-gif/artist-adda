import mongoose from 'mongoose';
import { baseSchemaOptions, fileSchema } from './common.js';
import { GENRES, LANGUAGES } from '../config/constants.js';

const labelProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    labelName: { type: String, required: true, trim: true, maxlength: 160, index: 'text' },
    about: { type: String, trim: true, maxlength: 3000, default: '' },
    website: { type: String, trim: true, maxlength: 300, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 200, default: '' },
    phone: { type: String, trim: true, maxlength: 32, default: '' },
    location: { type: String, trim: true, maxlength: 120, default: '' },
    foundedYear: { type: Number, min: 1900, max: 2100, default: null },
    labelType: {
      type: String,
      enum: ['independent', 'major', 'sublabel', 'distributor', 'publisher'],
      default: 'independent',
    },
    genresOfInterest: { type: [{ type: String, enum: GENRES }], default: [], index: true },
    languagesOfInterest: { type: [{ type: String, enum: LANGUAGES }], default: [], index: true },
    logo: { type: fileSchema, default: null },
    verificationDocument: { type: fileSchema, default: null },
    verified: { type: Boolean, default: false, index: true },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verificationNote: { type: String, trim: true, maxlength: 500, default: '' },
  },
  baseSchemaOptions,
);

labelProfileSchema.index({ createdAt: -1 });

export const LabelProfile =
  mongoose.models.LabelProfile || mongoose.model('LabelProfile', labelProfileSchema);
export default LabelProfile;
