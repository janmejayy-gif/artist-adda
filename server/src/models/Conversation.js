import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      required: true,
      index: true,
    },
    subject: { type: String, trim: true, maxlength: 200, default: 'Conversation' },
    submission: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', default: null },
    proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', default: null },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, trim: true, maxlength: 200, default: '' },
    /** userId -> unread count. Map keeps reads cheap without scanning messages. */
    unread: { type: Map, of: Number, default: () => new Map() },
  },
  baseSchemaOptions,
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

conversationSchema.statics.findBetween = function findBetween(a, b) {
  return this.findOne({ participants: { $all: [a, b], $size: 2 } });
};

export const Conversation =
  mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
export default Conversation;
