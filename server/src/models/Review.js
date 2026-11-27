import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';
import { REVIEW_STATE_VALUES, REVIEW_STATE } from '../config/constants.js';

const reviewSchema = new mongoose.Schema(
  {
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      required: true,
      index: true,
    },
    label: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    labelName: { type: String, trim: true, default: '' },
    state: { type: String, enum: REVIEW_STATE_VALUES, default: REVIEW_STATE.VIEWED, index: true },
    rating: { type: Number, min: 1, max: 5, default: null },
    note: { type: String, trim: true, maxlength: 1500, default: '' },
    contactedAt: { type: Date, default: null },
    firstViewedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

reviewSchema.index({ submission: 1, label: 1 }, { unique: true });
reviewSchema.index({ label: 1, state: 1, updatedAt: -1 });

export const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);
export default Review;
