import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

/**
 * Platform-curated featured artists.
 *
 * These are editorial entries the platform chooses to surface — they are NOT
 * registered user accounts, so they carry no fabricated biography, follower
 * count, stream tally or social link. Only the name and the role description
 * supplied by the curation source are stored, plus an optional note.
 *
 * `isPlaceholder` marks a slot that exists to show the layout works (for
 * example "Next Big Sound") rather than a verified real artist; the UI labels
 * those visibly so nobody mistakes one for a member of the platform.
 *
 * When a curated artist also has a real ArtistProfile, `profile` links to it
 * and the tile navigates to that profile.
 */
const featuredArtistSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, trim: true, maxlength: 120, default: '' },
    /** One short editorial line. Never achievements or metrics. */
    note: { type: String, trim: true, maxlength: 280, default: '' },
    avatarUrl: { type: String, trim: true, maxlength: 500, default: '' },
    profile: { type: mongoose.Schema.Types.ObjectId, ref: 'ArtistProfile', default: null },
    /** Set for a slot that demonstrates the layout rather than a real person. */
    isPlaceholder: { type: Boolean, default: false },
    /** Display order; lower first. */
    order: { type: Number, default: 0, index: true },
    active: { type: Boolean, default: true, index: true },
  },
  baseSchemaOptions,
);

featuredArtistSchema.index({ active: 1, order: 1 });

export const FeaturedArtist =
  mongoose.models.FeaturedArtist || mongoose.model('FeaturedArtist', featuredArtistSchema);
export default FeaturedArtist;
