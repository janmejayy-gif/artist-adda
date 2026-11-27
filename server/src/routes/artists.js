import { Router } from 'express';
import { z } from 'zod';
import ArtistProfile from '../models/ArtistProfile.js';
import Submission from '../models/Submission.js';
import { ROLES, SUBMISSION_STATUS, USER_STATUS, VISIBILITY } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadImage, toStoredFile, discardUpload } from '../middleware/upload.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { escapeRegex, paginated } from '../utils/pagination.js';
import {
  genreEnum,
  languageEnum,
  objectId,
  parseQuery,
  parseSchema,
  socialsSchema,
} from '../utils/validation.js';
import { media, toArtistDTO, toSongDTO } from '../services/serializers.js';

const router = Router();

export function artistCompleteness(profile, user) {
  const signals = [
    profile.stageName,
    profile.bio && profile.bio.length > 40,
    profile.genres?.length,
    profile.languages?.length,
    profile.city,
    profile.socials?.instagram || profile.socials?.website || profile.socials?.youtube,
    profile.avatar || user?.avatar,
    profile.portfolio?.length,
  ];
  return Math.round((signals.filter(Boolean).length / signals.length) * 100);
}

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  q: z.string().trim().max(120).optional(),
  genre: z.string().trim().max(40).optional(),
  language: z.string().trim().max(40).optional(),
  sort: z.enum(['newest', 'genre']).default('newest'),
});

/** Public artist directory. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = parseQuery(listQuerySchema, req.query);
    const match = {};
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      match.$or = [{ stageName: rx }, { bio: rx }, { skills: rx }, { city: rx }];
    }
    if (query.genre) match.genres = query.genre;
    if (query.language) match.languages = query.language;

    const pipeline = [
      { $match: match },
      { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userDoc' } },
      { $unwind: '$userDoc' },
      { $match: { 'userDoc.status': USER_STATUS.ACTIVE } },
      { $sort: query.sort === 'genre' ? { stageName: 1 } : { createdAt: -1 } },
      {
        $facet: {
          items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
          total: [{ $count: 'count' }],
        },
      },
    ];

    const [result] = await ArtistProfile.aggregate(pipeline);
    const items = result.items || [];
    const total = result.total?.[0]?.count || 0;

    const submissionCounts = items.length
      ? await Submission.aggregate([
          {
            $match: {
              artist: { $in: items.map((item) => item.userDoc._id) },
              status: { $in: [SUBMISSION_STATUS.SHORTLISTED, SUBMISSION_STATUS.LABEL_INTERESTED, SUBMISSION_STATUS.NEGOTIATION] },
            },
          },
          { $group: { _id: '$artist', count: { $sum: 1 } } },
        ])
      : [];
    const countByArtist = Object.fromEntries(
      submissionCounts.map((row) => [String(row._id), row.count]),
    );

    res.json(
      paginated(
        items.map((item) => ({
          ...toArtistDTO(item, item.userDoc),
          traction: countByArtist[String(item.userDoc._id)] || 0,
        })),
        total,
        query,
      ),
    );
  }),
);

/** The signed-in artist's own profile — declared before '/:id'. */
router.get(
  '/me',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const profile = await ArtistProfile.findOne({ user: req.user._id });
    if (!profile) throw notFound('Artist profile not found.');
    res.json({
      profile: toArtistDTO(profile, req.user),
      completeness: artistCompleteness(profile, req.user),
    });
  }),
);

const profileUpdateSchema = z.object({
  stageName: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
  genres: z.array(genreEnum).max(8).optional(),
  languages: z.array(languageEnum).max(10).optional(),
  skills: z.array(z.string().trim().max(40)).max(20).optional(),
  socials: socialsSchema.optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
});

router.patch(
  '/me',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const data = parseSchema(profileUpdateSchema, req.body);
    const profile = await ArtistProfile.findOne({ user: req.user._id });
    if (!profile) throw notFound('Artist profile not found.');

    if (data.socials) {
      profile.socials = { ...profile.socials.toObject?.() ?? profile.socials, ...data.socials };
      delete data.socials;
    }
    Object.assign(profile, data);
    await profile.save();

    res.json({ profile: toArtistDTO(profile, req.user), completeness: artistCompleteness(profile, req.user) });
  }),
);

router.post(
  '/me/avatar',
  authenticate,
  requireRole(ROLES.ARTIST),
  uploadImage('image', 'avatars'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Choose an image to upload.');
    const profile = await ArtistProfile.findOne({ user: req.user._id });
    if (!profile) {
      discardUpload(req.file);
      throw notFound('Artist profile not found.');
    }
    try {
      const stored = toStoredFile(req.file);
      profile.avatar = stored;
      req.user.avatar = stored;
      await Promise.all([profile.save(), req.user.save()]);
      res.status(201).json({ avatarUrl: media.avatar(req.user._id, stored) });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  }),
);

router.post(
  '/me/cover',
  authenticate,
  requireRole(ROLES.ARTIST),
  uploadImage('image', 'covers'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Choose an image to upload.');
    const profile = await ArtistProfile.findOne({ user: req.user._id });
    if (!profile) {
      discardUpload(req.file);
      throw notFound('Artist profile not found.');
    }
    try {
      profile.cover = toStoredFile(req.file);
      await profile.save();
      res.status(201).json({ coverUrl: media.artistCover(profile._id, profile.cover) });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  }),
);

router.post(
  '/me/portfolio',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({
        title: z.string().trim().min(1).max(160),
        url: z.string().trim().url('Enter a valid link'),
        type: z.enum(['video', 'track', 'live', 'press', 'other']).default('track'),
        description: z.string().trim().max(400).optional(),
      }),
      req.body,
    );
    const profile = await ArtistProfile.findOne({ user: req.user._id });
    if (!profile) throw notFound('Artist profile not found.');
    if (profile.portfolio.length >= 12) {
      throw badRequest('Your portfolio is full — remove an item before adding another.');
    }
    profile.portfolio.push(data);
    await profile.save();
    res.status(201).json({ profile: toArtistDTO(profile, req.user) });
  }),
);

router.delete(
  '/me/portfolio/:itemId',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const itemId = parseSchema(objectId, req.params.itemId);
    const profile = await ArtistProfile.findOne({ user: req.user._id });
    if (!profile) throw notFound('Artist profile not found.');
    profile.portfolio = profile.portfolio.filter((item) => String(item._id) !== itemId);
    await profile.save();
    res.json({ profile: toArtistDTO(profile, req.user) });
  }),
);

/** Public artist profile with their publicly visible submissions. */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const profile = await ArtistProfile.findById(id).populate('user', 'name status role createdAt');
    if (!profile || profile.user?.status !== USER_STATUS.ACTIVE) {
      throw notFound('Artist not found.');
    }

    const submissions = await Submission.find({
      artist: profile.user._id,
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
    })
      .sort({ submittedAt: -1 })
      .limit(12)
      .populate('song')
      .lean();

    res.json({
      profile: toArtistDTO(profile, profile.user),
      submissions: submissions.map((submission) => ({
        id: String(submission._id),
        title: submission.title,
        genre: submission.genre,
        language: submission.language,
        category: submission.category,
        status: submission.status,
        submittedAt: submission.submittedAt,
        song: submission.song
          ? toSongDTO(submission.song, { includePrivate: false })
          : null,
      })),
      stats: {
        songs: submissions.length,
        genres: profile.genres?.length || 0,
      },
    });
  }),
);

export default router;
