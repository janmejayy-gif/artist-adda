import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { optionalAuth } from '../middleware/auth.js';
import { getSettings } from '../services/settings.js';
import { escapeRegex, paginated } from '../utils/pagination.js';
import { parseQuery, parseSchema, genreEnum, languageEnum } from '../utils/validation.js';
import Submission from '../models/Submission.js';
import Song from '../models/Song.js';
import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import FeaturedArtist from '../models/FeaturedArtist.js';
import User from '../models/User.js';
import {
  GENRES,
  LANGUAGES,
  SUBMISSION_CATEGORIES,
  SUBMISSION_STATUS,
  USER_STATUS,
  VISIBILITY,
} from '../config/constants.js';
import { media, toArtistDTO, toLabelDTO } from '../services/serializers.js';
import { SUBMISSION_STATUS_VALUES } from '../config/constants.js';

const router = Router();

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  q: z.string().trim().max(120).optional(),
  genre: genreEnum.optional(),
  language: languageEnum.optional(),
  category: z.string().trim().max(40).optional(),
  sort: z.enum(['newest', 'trending']).default('newest'),
});

/**
 * Public discovery feed. Only submissions the artist marked public appear, and
 * only metadata — audio never has a public URL, it is streamed through the
 * authenticated media route.
 */
router.get(
  '/songs',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    if (!settings.allowPublicDiscovery) return res.json(paginated([], 0, { page: 1, limit: 12 }));

    const query = parseQuery(querySchema, req.query);
    const filter = {
      visibility: VISIBILITY.PUBLIC,
      status: {
        $in: [
          SUBMISSION_STATUS.SUBMITTED,
          SUBMISSION_STATUS.UNDER_REVIEW,
          SUBMISSION_STATUS.SHORTLISTED,
          SUBMISSION_STATUS.LABEL_INTERESTED,
          SUBMISSION_STATUS.NEGOTIATION,
        ],
      },
    };
    if (query.genre) filter.genre = query.genre;
    if (query.language) filter.language = query.language;
    if (query.category) filter.category = query.category;
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ title: rx }, { artistStageName: rx }];
    }

    const sort =
      query.sort === 'trending'
        ? { shortlistCount: -1, interestCount: -1, views: -1, submittedAt: -1 }
        : { submittedAt: -1 };

    const [items, total] = await Promise.all([
      Submission.find(filter)
        .sort(sort)
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .populate('song')
        .lean(),
      Submission.countDocuments(filter),
    ]);

    const artistUsers = [...new Set(items.map((item) => String(item.artist)))];
    const profiles = await ArtistProfile.find({ user: { $in: artistUsers } }).lean();
    const byUser = Object.fromEntries(profiles.map((p) => [String(p.user), p]));

    res.json(
      paginated(
        items.map((item) => {
          const profile = byUser[String(item.artist)];
          return {
            id: String(item._id),
            songId: item.song ? String(item.song._id) : null,
            title: item.title,
            genre: item.genre,
            language: item.language,
            category: item.category,
            pitch: item.pitch,
            submittedAt: item.submittedAt,
            coverUrl: item.song ? media.songCover(item.song._id, item.song.cover) : null,
            hasDemo: Boolean(item.song?.audio?.demo?.path),
            hasFinal: Boolean(item.song?.audio?.final?.path),
            signals: {
              labelsInterested: item.interestCount || 0,
              shortlists: item.shortlistCount || 0,
            },
            artist: profile
              ? {
                  id: String(profile._id),
                  stageName: profile.stageName,
                  genres: profile.genres,
                  avatarUrl: media.avatar(profile.user, profile.avatar),
                  isVerified: profile.isVerified,
                  city: profile.city,
                }
              : null,
          };
        }),
        total,
        query,
      ),
    );
  }),
);

/** Real platform numbers for the landing page — computed, never hardcoded. */
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [artists, labels, verifiedLabels, songs, openSubmissions, genres] = await Promise.all([
      User.countDocuments({ role: 'artist', status: USER_STATUS.ACTIVE }),
      User.countDocuments({ role: 'label', status: USER_STATUS.ACTIVE }),
      LabelProfile.countDocuments({ verified: true }),
      Song.countDocuments({ isDeleted: false }),
      Submission.countDocuments({ isOpen: true }),
      Submission.aggregate([
        { $match: { isOpen: true } },
        { $group: { _id: '$genre', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
    ]);

    res.json({
      artists,
      labels,
      verifiedLabels,
      songs,
      openSubmissions,
      topGenres: genres.map((row) => ({ genre: row._id, count: row.count })),
    });
  }),
);

/** Genre/language vocabulary plus the public platform settings. */
router.get(
  '/meta',
  asyncHandler(async (_req, res) => {
    const settings = await getSettings();
    res.json({
      genres: GENRES,
      languages: LANGUAGES,
      categories: SUBMISSION_CATEGORIES,
      statuses: SUBMISSION_STATUS_VALUES,
      platform: {
        name: settings.platformName,
        tagline: settings.tagline,
        announcement: settings.announcement,
        supportEmail: settings.supportEmail,
        allowRegistrations: settings.allowRegistrations,
        allowPublicDiscovery: settings.allowPublicDiscovery,
        requireLabelVerification: settings.requireLabelVerification,
        maxSubmissionsPerArtist: settings.maxSubmissionsPerArtist,
      },
    });
  }),
);

/** Featured artists for the landing page: those with the most label engagement. */
router.get(
  '/artists',
  asyncHandler(async (_req, res) => {
    const ranked = await Submission.aggregate([
      { $match: { isOpen: true } },
      {
        $group: {
          _id: '$artist',
          signals: { $sum: { $add: ['$interestCount', '$shortlistCount'] } },
          submissions: { $sum: 1 },
        },
      },
      { $sort: { signals: -1, submissions: -1 } },
      { $limit: 8 },
    ]);

    const profiles = await ArtistProfile.find({ user: { $in: ranked.map((row) => row._id) } })
      .populate('user', 'name')
      .lean();
    const byUser = Object.fromEntries(profiles.map((p) => [String(p.user?._id ?? p.user), p]));

    res.json({
      items: ranked
        .map((row) => {
          const profile = byUser[String(row._id)];
          return profile
            ? { ...toArtistDTO(profile, profile.user), signals: row.signals, submissions: row.submissions }
            : null;
        })
        .filter(Boolean),
    });
  }),
);

/**
 * Platform-curated featured artists.
 *
 * Deliberately returns only curated fields: no biographies, follower counts or
 * streaming figures are invented for these entries. A placeholder slot says so.
 */
router.get(
  '/featured-artists',
  asyncHandler(async (_req, res) => {
    const entries = await FeaturedArtist.find({ active: true })
      .sort({ order: 1, createdAt: 1 })
      .limit(12)
      .populate('profile', 'stageName genres city avatarUrl')
      .lean();

    res.json({
      items: entries.map((entry) => ({
        id: String(entry._id),
        name: entry.name,
        role: entry.role || '',
        note: entry.note || '',
        isPlaceholder: Boolean(entry.isPlaceholder),
        // Only a real profile can be navigated to; curated-only entries cannot.
        profileId: entry.profile?._id ? String(entry.profile._id) : null,
        genres: entry.profile?.genres || [],
        city: entry.profile?.city || '',
        avatarUrl: entry.profile?.avatarUrl || entry.avatarUrl || null,
      })),
    });
  }),
);

/** Verified labels, presented as the platform's demand side. */router.get(
  '/labels',
  asyncHandler(async (_req, res) => {
    const labels = await LabelProfile.find({ verified: true })
      .populate('user', 'name')
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean();
    res.json({ items: labels.map((label) => toLabelDTO(label, label.user)) });
  }),
);

export default router;
