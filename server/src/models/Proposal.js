import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';
import { DEAL_TYPE_VALUES, PROPOSAL_STATUS, PROPOSAL_STATUS_VALUES } from '../config/constants.js';

const termsSchema = new mongoose.Schema(
  {
    dealType: { type: String, enum: DEAL_TYPE_VALUES, required: true },
    royaltyPercent: { type: Number, min: 0, max: 100, default: 0 },
    advanceAmount: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: 'INR', maxlength: 8 },
    territory: { type: String, trim: true, maxlength: 200, default: 'Worldwide' },
    termMonths: { type: Number, min: 0, max: 600, default: 12 },
    exclusivity: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { _id: false },
);

const versionSchema = new mongoose.Schema(
  {
    terms: { type: termsSchema, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: true },
);

const proposalSchema = new mongoose.Schema(
  {
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      required: true,
      index: true,
    },
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', index: true },
    artist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    labelName: { type: String, trim: true, default: '' },
    songTitle: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    terms: { type: termsSchema, required: true },
    versions: { type: [versionSchema], default: [] },
    status: {
      type: String,
      enum: PROPOSAL_STATUS_VALUES,
      default: PROPOSAL_STATUS.PROPOSED,
      index: true,
    },
    parentProposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', default: null },
    respondedAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    agreement: { type: mongoose.Schema.Types.ObjectId, ref: 'Agreement', default: null },
  },
  baseSchemaOptions,
);

proposalSchema.index({ artist: 1, status: 1, createdAt: -1 });
proposalSchema.index({ label: 1, status: 1, createdAt: -1 });

export const Proposal = mongoose.models.Proposal || mongoose.model('Proposal', proposalSchema);
export default Proposal;
