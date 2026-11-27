import { Router } from 'express';
import { z } from 'zod';
import LabelProfile from '../models/LabelProfile.js';
import ArtistProfile from '../models/ArtistProfile.js';
import Submission from '../models/Submission.js';
import Review from '../models/Review.js';
import Proposal from '../models/Proposal.js';
import User from '../models/User.js';
import { DISCOVERABLE_STATUSES, ROLES, USER_STATUS } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadImage, uploadVerification, toStoredFile, discardUpload } from '../middleware/upload.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { escapeRegex, paginated, parsePagination } from '../utils/pagination.js';
import { genreEnum, languageEnum, objectId, optionalUrl, parseQuery, parseSchema } from '../utils/validation.js';
import { media, toLabelDTO } from '../services/serializers.js';
import { getSettings } from '../services/settings.js';
import { createNotification } from '../services/notifications.js';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  q: z.string().trim().max(120).optional(),
  genre: z.string().trim().max(40).optional(),
  labelType: z.enum(['independent', 'major', 'sublabel', 'distributor', 'publisher']).optional(),
  verifiedOnly: z.enum(['true', 'false']).default('true'),
});

/** Public directory of labels that have completed verification. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const query = parseQuery(listQuerySchema, req.query);
    if (!settings.allowPublicDiscovery) return res.json(paginated([], 0, query));

    const match = {};
    if (query.verifiedOnly === 'true') match.verified = true;
    if (query.genre) match.genresOfInterest = query.genre;
    if (query.labelType) match.labelType = query.labelType;
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      match.$or = [{ labelName: rx }, { about: rx }, { location: rx }];
    }

    const pipeline = [
      { $match: match },
      { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userDoc' } },
      { $unwind: '$userDoc' },
      { $match: { 'userDoc.status': USER_STATUS.ACTIVE } },
      { $sort: { verified: -1, labelName: 1 } },
      {
        $facet: {
          items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
          total: [{ $count: 'count' }],
        },
      },
    ];

    const [result] = await LabelProfile.aggregate(pipeline);
    const items = result.items || [];
    res.json(
      paginated(items.map((label) => toLabelDTO(label, label.userDoc)), result.total?.[0]?.count || 0, query),
    );
  }),
);

/** Own label profile. */
router.get(
  '/me',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const profile = await LabelProfile.findOne({ user: req.user._id });
    if (!profile) throw notFound('Label profile not found.');

    const settings = await getSettings();
    const [submissionCount, shortlisted, interested, activeProposals] = await Promise.all([
      Submission.countDocuments({ status: { $in: DISCOVERABLE_STATUSES } }),
      Review.countDocuments({ label: req.user._id, state: 'shortlisted' }),
      Review.countDocuments({ label: req.user._id, state: 'interested' }),
      Proposal.countDocuments({ label: req.user._id, status: { $in: ['proposed', 'countered'] } }),
    ]);

    res.json({
      profile: toLabelDTO(profile, req.user, { includeContact: true }),
      verificationRequired: settings.requireLabelVerification,
      canListen: !settings.requireLabelVerification || profile.verified,
      stats: { availableSubmissions: submissionCount, shortlisted, interested, activeProposals },
    });
  }),
);

const updateSchema = z.object({
  labelName: z.string().trim().min(1).max(160).optional(),
  about: z.string().trim().max(3000).optional(),
  website: optionalUrl,
  contactEmail: z.union([z.literal(''), z.string().trim().email()]).optional(),
  phone: z.string().trim().max(32).optional(),
  location: z.string().trim().max(120).optional(),
  foundedYear: z.coerce.number().int().min(1900).max(2100).nullable().optional(),
  labelType: z.enum(['independent', 'major', 'sublabel', 'distributor', 'publisher']).optional(),
  genresOfInterest: z.array(genreEnum).max(10).optional(),
  languagesOfInterest: z.array(languageEnum).max(12).optional(),
});

router.patch(
  '/me',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const data = parseSchema(updateSchema, req.body);
    const profile = await LabelProfile.findOne({ user: req.user._id });
    if (!profile) throw notFound('Label profile not found.');

    const identityChanged =
      (data.labelName !== undefined && data.labelName !== profile.labelName) ||
      (data.website !== undefined && data.website !== profile.website);

    Object.assign(profile, data);
    // Editing identity details invalidates a previous verification.
    if (identityChanged && profile.verified) {
      profile.verified = false;
      profile.verifiedAt = null;
      profile.verificationNote = 'Re-verification required after a profile change.';
    }
    await profile.save();
    res.json({ profile: toLabelDTO(profile, req.user, { includeContact: true }) });
  }),
);

router.post(
  '/me/logo',
  authenticate,
  requireRole(ROLES.LABEL),
  uploadImage('image', 'logo'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Choose an image to upload.');
    const profile = await LabelProfile.findOne({ user: req.user._id });
    if (!profile) {
      discardUpload(req.file);
      throw notFound('Label profile not found.');
    }
    try {
      profile.logo = toStoredFile(req.file);
      await profile.save();
      res.status(201).json({ logoUrl: media.labelLogo(profile._id, profile.logo) });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  }),
);

router.post(
  '/me/verification-document',
  authenticate,
  requireRole(ROLES.LABEL),
  uploadVerification('document'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Choose a document to upload.');
    const profile = await LabelProfile.findOne({ user: req.user._id });
    if (!profile) {
      discardUpload(req.file);
      throw notFound('Label profile not found.');
    }
    try {
      profile.verificationDocument = toStoredFile(req.file);
      profile.verificationNote = 'Document received — awaiting platform review.';
      await profile.save();
      const admins = await User.find({ role: ROLES.ADMIN }).select('_id');
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin._id,
            type: 'verification',
            title: 'New label verification document',
            body: `${profile.labelName} uploaded a verification document.`,
            link: '/admin/labels',
          }),
        ),
      );
      res.status(201).json({ message: 'Document uploaded. Our team will review your label.' });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  }),
);

/** The signed-in label's own reviews — powers the private shortlist. */
router.get(
  '/me/reviews',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 60 });
    const filter = { label: req.user._id };
    if (req.query.state) {
      const states = String(req.query.state)
        .split(',')
        .map((state) => state.trim().toLowerCase())
        .filter(Boolean);
      if (states.length) filter.state = { $in: states };
    }

    const [reviews, total, counts] = await Promise.all([
      Review.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Review.countDocuments(filter),
      Review.aggregate([
        { $match: { label: req.user._id } },
        { $group: { _id: '$state', count: { $sum: 1 } } },
      ]),
    ]);

    const submissions = await Submission.find({
      _id: { $in: reviews.map((review) => review.submission) },
    })
      .select('title genre language category status artistStageName views listenCount interestCount shortlistCount submittedAt song')
      .lean();
    const byId = Object.fromEntries(submissions.map((item) => [String(item._id), item]));

    res.json({
      ...paginated(
        reviews
          .map((review) => {
            const submission = byId[String(review.submission)];
            if (!submission) return null;
            return {
              review: {
                id: String(review._id),
                state: review.state,
                rating: review.rating,
                note: review.note,
                updatedAt: review.updatedAt,
                firstViewedAt: review.firstViewedAt,
              },
              submission: {
                id: String(submission._id),
                title: submission.title,
                genre: submission.genre,
                language: submission.language,
                category: submission.category,
                status: submission.status,
                artistStageName: submission.artistStageName,
                submittedAt: submission.submittedAt,
              },
            };
          })
          .filter(Boolean),
        total,
        { page, limit },
      ),
      counts: Object.fromEntries(counts.map((row) => [row._id, row.count])),
    });
  }),
);

/** Public label profile. */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const profile = await LabelProfile.findById(id).populate('user', 'name status');
    if (!profile || profile.user?.status !== USER_STATUS.ACTIVE) {
      throw notFound('Label not found.');
    }
    const topGenres = profile.genresOfInterest || [];
    const signedArtists = topGenres.length
      ? await ArtistProfile.countDocuments({ genres: { $in: topGenres } })
      : 0;
    res.json({
      profile: toLabelDTO(profile, profile.user),
      activities: {
        genresOfInterest: topGenres,
        languagesOfInterest: profile.languagesOfInterest || [],
        artistsInGenres: signedArtists,
      },
    });
  }),
);

export default router;
