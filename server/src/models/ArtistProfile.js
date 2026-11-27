import mongoose from 'mongoose';
import { baseSchemaOptions, fileSchema } from './common.js';
import { GENRES, LANGUAGES } from '../config/constants.js';

const portfolioItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    type: {
      type: String,
      enum: ['video', 'track', 'live', 'press', 'other'],
      default: 'track',
    },
    description: { type: String, trim: true, maxlength: 400, default: '' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const artistProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    stageName: { type: String, required: true, trim: true, maxlength: 120, index: 'text' },
    bio: { type: String, trim: true, maxlength: 2000, default: '' },
    tagline: { type: String, trim: true, maxlength: 160, default: '' },
    genres: {
      type: [{ type: String, enum: GENRES }],
      default: [],
      index: true,
    },
    languages: {
      type: [{ type: String, enum: LANGUAGES }],
      default: [],
      index: true,
    },
    skills: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] },
    socials: {
      instagram: { type: String, trim: true, maxlength: 300, default: '' },
      youtube: { type: String, trim: true, maxlength: 300, default: '' },
      spotify: { type: String, trim: true, maxlength: 300, default: '' },
      soundcloud: { type: String, trim: true, maxlength: 300, default: '' },
      x: { type: String, trim: true, maxlength: 300, default: '' },
      website: { type: String, trim: true, maxlength: 300, default: '' },
    },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    country: { type: String, trim: true, maxlength: 80, default: '' },
    avatar: { type: fileSchema, default: null },
    cover: { type: fileSchema, default: null },
    portfolio: { type: [portfolioItemSchema], default: [] },
    /** Set by an admin; independent of a label's business verification. */
    isVerified: { type: Boolean, default: false },
    followers: { type: Number, default: 0 },
  },
  baseSchemaOptions,
);

artistProfileSchema.index({ createdAt: -1 });
// Note: genres and languages are both arrays, so they are indexed individually
// on the field definitions — MongoDB cannot build a compound index across
// parallel arrays.

export const ArtistProfile =
  mongoose.models.ArtistProfile || mongoose.model('ArtistProfile', artistProfileSchema);
export default ArtistProfile;
