import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';
import { AGREEMENT_STATUS, AGREEMENT_STATUS_VALUES } from '../config/constants.js';

const consentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, trim: true, default: '' },
    at: { type: Date, default: null },
    ip: { type: String, default: '' },
    statement: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false },
);

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
    snapshot: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: true },
);

const agreementSchema = new mongoose.Schema(
  {
    submission: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true, index: true },
    proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true, index: true },
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true, index: true },
    artist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    songTitle: { type: String, trim: true, default: '' },
    labelName: { type: String, trim: true, default: '' },
    dealType: { type: String, required: true },
    terms: { type: mongoose.Schema.Types.Mixed, required: true },
    /**
     * Artist Adda never transfers copyright as part of a deal record. The
     * artist remains the owner of the master and composition unless they sign
     * an entirely separate transfer elsewhere — this platform only records
     * licence, distribution, publishing and collaboration terms.
     */
    ownership: {
      retainedByArtist: { type: Boolean, default: true, immutable: true },
      copyrightTransfer: { type: Boolean, default: false, immutable: true },
      statement: {
        type: String,
        default:
          'Copyright in the sound recording and underlying composition remains with the artist. This agreement grants rights only to the extent described in its terms.',
      },
    },
    status: {
      type: String,
      enum: AGREEMENT_STATUS_VALUES,
      default: AGREEMENT_STATUS.PENDING_ARTIST_CONSENT,
      index: true,
    },
    consents: {
      label: { type: consentSchema, default: () => ({}) },
      artist: { type: consentSchema, default: () => ({}) },
    },
    audit: { type: [auditEntrySchema], default: [] },
    effectiveAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

agreementSchema.index({ artist: 1, createdAt: -1 });
agreementSchema.index({ label: 1, createdAt: -1 });

export const Agreement = mongoose.models.Agreement || mongoose.model('Agreement', agreementSchema);
export default Agreement;
