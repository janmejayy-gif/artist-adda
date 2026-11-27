import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';
import {
  DISCOVERABLE_STATUSES,
  SUBMISSION_CATEGORIES,
  SUBMISSION_STATUS,
  SUBMISSION_STATUS_VALUES,
  VISIBILITY,
  VISIBILITY_VALUES,
} from '../config/constants.js';

const statusEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: SUBMISSION_STATUS_VALUES, required: true },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, default: '' },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: true },
);

const submissionSchema = new mongoose.Schema(
  {
    artist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true, index: true },
    category: {
      type: String,
      enum: SUBMISSION_CATEGORIES,
      default: 'Single',
      index: true,
    },
    visibility: {
      type: String,
      enum: VISIBILITY_VALUES,
      default: VISIBILITY.LABELS_ONLY,
      index: true,
    },
    status: {
      type: String,
      enum: SUBMISSION_STATUS_VALUES,
      default: SUBMISSION_STATUS.SUBMITTED,
      index: true,
    },
    /** Denormalised for fast label-side filtering and search. */
    title: { type: String, trim: true, index: true },
    genre: { type: String, trim: true, index: true },
    language: { type: String, trim: true, index: true },
    artistStageName: { type: String, trim: true, index: true },
    pitch: { type: String, trim: true, maxlength: 2000, default: '' },
    statusHistory: { type: [statusEventSchema], default: [] },
    views: { type: Number, default: 0 },
    listenCount: { type: Number, default: 0 },
    interestCount: { type: Number, default: 0 },
    shortlistCount: { type: Number, default: 0 },
    rejectionCount: { type: Number, default: 0 },
    isModerated: { type: Boolean, default: false },
    moderationNote: { type: String, trim: true, maxlength: 500, default: '' },
    submittedAt: { type: Date, default: Date.now, index: true },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    /** True while the submission is still in play — drives the unique index below. */
    isOpen: { type: Boolean, default: true, index: true },
    closedAt: { type: Date, default: null },
    closedReason: { type: String, trim: true, default: '' },
  },
  baseSchemaOptions,
);

// Label discovery: newest open submissions per genre/language.
submissionSchema.index({ status: 1, submittedAt: -1 });
submissionSchema.index({ genre: 1, language: 1, status: 1 });
submissionSchema.index({ artist: 1, createdAt: -1 });

/** A song may only have one open submission at a time. */
submissionSchema.index(
  { song: 1 },
  {
    unique: true,
    partialFilterExpression: { isOpen: true },
    name: 'one_open_submission_per_song',
  },
);

submissionSchema.methods.recordStatus = function recordStatus(status, actor, note = '') {
  this.status = status;
  this.lastActivityAt = new Date();
  this.isOpen = DISCOVERABLE_STATUSES.includes(status);
  if (status === SUBMISSION_STATUS.CLOSED) this.closedAt = new Date();
  this.statusHistory.push({
    status,
    at: new Date(),
    by: actor?._id ?? null,
    byRole: actor?.role ?? 'system',
    note,
  });
};

export const Submission =
  mongoose.models.Submission || mongoose.model('Submission', submissionSchema);
export default Submission;
