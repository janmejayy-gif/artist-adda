import mongoose from 'mongoose';
import { baseSchemaOptions, fileSchema } from './common.js';
import { GENRES, LANGUAGES } from '../config/constants.js';

export const COPYRIGHT_DECLARATION_VERSION = '1.0';

export const COPYRIGHT_DECLARATION_TEXT = [
  'I declare that this recording and the underlying composition are my original work,',
  'or that I hold all rights and clearances necessary to submit them to Artist Adda.',
  'I understand that submitting a song does not transfer ownership of my copyright to',
  'Artist Adda or to any label. Any licence, distribution or publishing arrangement is',
  'only created through a separate written agreement I explicitly accept.',
].join(' ');

const creditSchema = new mongoose.Schema(
  {
    composer: { type: String, trim: true, maxlength: 200, default: '' },
    lyricist: { type: String, trim: true, maxlength: 200, default: '' },
    producer: { type: String, trim: true, maxlength: 200, default: '' },
    mixingEngineer: { type: String, trim: true, maxlength: 200, default: '' },
    masteringEngineer: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { _id: false },
);

const collaboratorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, trim: true, maxlength: 80, default: 'co-writer' },
    splitPercent: { type: Number, min: 0, max: 100, default: 0 },
  },
  { _id: true },
);

const songSchema = new mongoose.Schema(
  {
    artist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160, index: true },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    genre: { type: String, enum: GENRES, required: true, index: true },
    language: { type: String, enum: LANGUAGES, required: true, index: true },
    durationSec: { type: Number, min: 0, max: 60 * 60 * 5, default: 0 },
    lyricsText: { type: String, trim: true, maxlength: 20000, default: '' },
    lyricsFile: { type: fileSchema, default: null },
    credits: { type: creditSchema, default: () => ({}) },
    collaborators: { type: [collaboratorSchema], default: [] },
    copyright: {
      isOriginal: { type: Boolean, default: false },
      ownsRights: { type: Boolean, default: false },
      containsSamples: { type: Boolean, default: false },
      sampleDetails: { type: String, trim: true, maxlength: 1000, default: '' },
      declarationAcceptedAt: { type: Date, default: null },
      declarationVersion: { type: String, default: null },
    },
    audio: {
      demo: { type: fileSchema, default: null },
      final: { type: fileSchema, default: null },
    },
    cover: { type: fileSchema, default: null },
    listenCount: { type: Number, default: 0 },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  baseSchemaOptions,
);

songSchema.index({ artist: 1, createdAt: -1 });

songSchema.methods.hasPlayableAudio = function hasPlayableAudio() {
  return Boolean(this.audio?.final?.path || this.audio?.demo?.path);
};

songSchema.methods.declarationComplete = function declarationComplete() {
  const c = this.copyright || {};
  return Boolean(c.isOriginal && c.ownsRights && c.declarationAcceptedAt && c.declarationVersion);
};

export const Song = mongoose.models.Song || mongoose.model('Song', songSchema);
export default Song;
