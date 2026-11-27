import { Router } from 'express';
import { z } from 'zod';
import Submission from '../models/Submission.js';
import Song from '../models/Song.js';
import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import Review from '../models/Review.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import {
  DISCOVERABLE_STATUSES,
  NOTIFICATION_TYPE,
  REVIEW_STATE,
  ROLES,
  SUBMISSION_STATUS,
  VISIBILITY,
} from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { escapeRegex, paginated } from '../utils/pagination.js';
import {
  categoryEnum,
  genreEnum,
  languageEnum,
  objectId,
  parseQuery,
  parseSchema,
  visibilityEnum,
} from '../utils/validation.js';
import {
  toArtistDTO,
  toLabelDTO,
  toReviewDTO,
  toSubmissionDTO,
} from '../services/serializers.js';
import { canListenToSubmission, getArtistProfile, getLabelProfile, assertCanEngage } from '../services/access.js';
import { getSettings } from '../services/settings.js';
import { transitionStatus, hasOpenSubmission, refreshSubmissionCounters } from '../services/workflow.js';
import { createNotification, notifyMany } from '../services/notifications.js';
import { recordAudit } from '../services/audit.js';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  q: z.string().trim().max(120).optional(),
  genre: genreEnum.optional(),
  language: languageEnum.optional(),
  category: categoryEnum.optional(),
  status: z.string().trim().max(30).optional(),
  sort: z.enum(['newest', 'oldest', 'trending']).default('newest'),
  artistId: objectId.optional(),
});

function sortSpec(sort) {
  if (sort === 'oldest') return { submittedAt: 1 };
  if (sort === 'trending')
    return { interestCount: -1, shortlistCount: -1, views: -1, submittedAt: -1 };
  return { submittedAt: -1 };
}

/**
 * Role-aware listing.
 * - artist: only their own submissions
 * - label: the discovery feed (verified labels only, respecting visibility)
 * - admin: everything
 */
router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const query = parseQuery(listQuerySchema, req.query);
    const filter = {};

    if (req.user.role === ROLES.ARTIST) {
      filter.artist = req.user._id;
    } else if (req.user.role === ROLES.LABEL) {
      const settings = await getSettings();
      if (!settings.allowPublicDiscovery) return res.json(paginated([], 0, query));
      filter.status = { $in: DISCOVERABLE_STATUSES };
      filter.visibility = { $in: [VISIBILITY.PUBLIC, VISIBILITY.LABELS_ONLY] };
    }

    if (query.status) {
      const requested = query.status.split(',').map((s) => s.trim().toUpperCase());
      filter.status =
        req.user.role === ROLES.LABEL
          ? { $in: requested.filter((s) => DISCOVERABLE_STATUSES.includes(s)) }
          : { $in: requested };
    }
    if (query.genre) filter.genre = query.genre;
    if (query.language) filter.language = query.language;
    if (query.category) filter.category = query.category;
    if (query.artistId && req.user.role === ROLES.ADMIN) filter.artist = query.artistId;
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ title: rx }, { artistStageName: rx }, { pitch: rx }];
    }

    const [items, total] = await Promise.all([
      Submission.find(filter)
        .sort(sortSpec(query.sort))
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .populate('song')
        .lean(),
      Submission.countDocuments(filter),
    ]);

    const artistIds = [...new Set(items.map((item) => String(item.artist)))];
    const profiles = await ArtistProfile.find({ user: { $in: artistIds } }).lean();
    const profileByUser = Object.fromEntries(profiles.map((p) => [String(p.user), p]));

    let reviewBySubmission = {};
    if (req.user.role === ROLES.LABEL && items.length) {
      const reviews = await Review.find({
        label: req.user._id,
        submission: { $in: items.map((item) => item._id) },
      }).lean();
      reviewBySubmission = Object.fromEntries(reviews.map((r) => [String(r.submission), r]));
    }

    let canListen = false;
    if (req.user.role === ROLES.ADMIN) {
      canListen = true;
    } else if (req.user.role === ROLES.LABEL) {
      const [settings, profile] = await Promise.all([
        getSettings(),
        getLabelProfile(req.user._id),
      ]);
      canListen = !settings.requireLabelVerification || Boolean(profile?.verified);
    }

    res.json({
      ...paginated(
        items.map((item) =>
          toSubmissionDTO(item, {
            song: item.song,
            artist: profileByUser[String(item.artist)]
              ? toArtistDTO(profileByUser[String(item.artist)])
              : null,
            viewerReview: reviewBySubmission[String(item._id)]
              ? toReviewDTO(reviewBySubmission[String(item._id)])
              : null,
            includePrivateSong: false,
          }),
        ),
        total,
        query,
      ),
      meta: { canListen, role: req.user.role },
    });
  }),
);

router.get(
  '/mine',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const query = parseQuery(listQuerySchema, req.query);
    const filter = { artist: req.user._id };
    if (query.status) filter.status = { $in: query.status.split(',').map((s) => s.trim().toUpperCase()) };

    const [items, total] = await Promise.all([
      Submission.find(filter)
        .sort({ submittedAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .populate('song')
        .lean(),
      Submission.countDocuments(filter),
    ]);

    res.json(
      paginated(
        items.map((item) => toSubmissionDTO(item, { song: item.song, includePrivateSong: true })),
        total,
        query,
      ),
    );
  }),
);

const createSchema = z.object({
  songId: objectId,
  category: categoryEnum.default('Single'),
  visibility: visibilityEnum.default(VISIBILITY.LABELS_ONLY),
  pitch: z.string().trim().max(2000).optional(),
});

router.post(
  '/',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const data = parseSchema(createSchema, req.body);
    const settings = await getSettings();

    const song = await Song.findOne({ _id: data.songId, artist: req.user._id, isDeleted: false });
    if (!song) throw notFound('Song not found.');

    if (!song.hasPlayableAudio()) {
      throw badRequest('Upload an audio file for this song before submitting it.');
    }
    if (!song.declarationComplete()) {
      throw badRequest('The copyright ownership declaration must be completed before submitting.');
    }
    if (await hasOpenSubmission(song._id)) {
      throw conflict('This song already has an open submission.');
    }
    if (settings.maxSubmissionsPerArtist > 0) {
      const openCount = await Submission.countDocuments({
        artist: req.user._id,
        status: { $ne: SUBMISSION_STATUS.CLOSED },
      });
      if (openCount >= settings.maxSubmissionsPerArtist) {
        throw conflict(
          `You have reached the platform limit of ${settings.maxSubmissionsPerArtist} open submissions.`,
        );
      }
    }

    const profile = await getArtistProfile(req.user._id);
    const submission = new Submission({
      artist: req.user._id,
      song: song._id,
      category: data.category,
      visibility: data.visibility,
      title: song.title,
      genre: song.genre,
      language: song.language,
      artistStageName: profile?.stageName || req.user.name,
      pitch: data.pitch || '',
      status: SUBMISSION_STATUS.SUBMITTED,
    });
    submission.recordStatus(SUBMISSION_STATUS.SUBMITTED, req.user, 'Submitted to the marketplace');
    await submission.save();

    await recordAudit(req, {
      action: 'submission.created',
      entityType: 'Submission',
      entityId: submission._id,
      meta: { song: String(song._id), visibility: submission.visibility },
    });

    // Notify verified labels whose stated interests match this genre.
    const matchingLabels = await LabelProfile.find({
      verified: true,
      $or: [{ genresOfInterest: song.genre }, { genresOfInterest: { $size: 0 } }],
    })
      .select('user labelName')
      .limit(25)
      .lean();

    await Promise.all([
      notifyMany(
        matchingLabels.map((label) => label.user),
        {
          type: NOTIFICATION_TYPE.SUBMISSION_UPDATE,
          title: `New ${song.genre} submission: "${song.title}"`,
          body: `${profile?.stageName || req.user.name} submitted a new ${song.language} ${song.genre} track for review.`,
          link: `/label/submissions/${submission._id}`,
        },
      ),
      createNotification({
        userId: req.user._id,
        type: NOTIFICATION_TYPE.SUBMISSION_UPDATE,
        title: 'Submission received',
        body: `"${song.title}" is now visible to verified labels. You will be notified when a label reviews it.`,
        link: `/artist/submissions/${submission._id}`,
      }),
    ]);

    res.status(201).json({
      submission: toSubmissionDTO(submission.toObject(), {
        song,
        includePrivateSong: true,
      }),
    });
  }),
);

/** Full detail with access checks, view counting and role-appropriate review visibility. */
router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const submission = await Submission.findById(id).populate('song');
    if (!submission) throw notFound('Submission not found.');

    const isOwner = String(submission.artist) === String(req.user._id);
    const isAdmin = req.user.role === ROLES.ADMIN;
    const isLabel = req.user.role === ROLES.LABEL;

    if (!isOwner && !isAdmin) {
      if (!isLabel) throw forbidden('You do not have access to this submission.');
      const settings = await getSettings();
      if (!settings.allowPublicDiscovery) throw forbidden('Discovery is currently disabled.');
      const labelProfile = await getLabelProfile(req.user._id);

      if (
        submission.visibility === VISIBILITY.INVITE_ONLY &&
        !(await Review.exists({ submission: submission._id, label: req.user._id }))
      ) {
        throw forbidden('This submission is invitation-only.');
      }
      if (!DISCOVERABLE_STATUSES.includes(submission.status)) {
        throw conflict('This submission is closed for review.');
      }

      // Opening a submission is worth exactly one view per label: the first
      // time. Reloading the page, or the platform team inspecting it, must not
      // inflate the artist's "label views" metric.
      const { value: review, lastErrorObject } = await Review.findOneAndUpdate(
        { submission: submission._id, label: req.user._id },
        {
          $setOnInsert: {
            submission: submission._id,
            label: req.user._id,
            labelName: labelProfile?.labelName || req.user.name,
            state: REVIEW_STATE.VIEWED,
            firstViewedAt: new Date(),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true, includeResultMetadata: true },
      );
      const isFirstView = lastErrorObject?.updatedExisting === false;

      if (isFirstView) {
        const counted = await Submission.findByIdAndUpdate(
          submission._id,
          { $inc: { views: 1 } },
          { new: true, select: 'views' },
        ).lean();
        // Keep the payload honest: report the count we just wrote, not the
        // snapshot loaded before it.
        if (counted) submission.views = counted.views;
      } else if (!review?.firstViewedAt) {
        // Backfill the review clock for rows created before it was tracked.
        await Review.updateOne(
          { _id: review._id },
          { $set: { firstViewedAt: new Date() } },
        );
      }
      if (
        submission.status === SUBMISSION_STATUS.SUBMITTED &&
        labelProfile?.verified
      ) {
        await transitionStatus(submission, SUBMISSION_STATUS.UNDER_REVIEW, req.user, {
          note: `${labelProfile.labelName} opened the submission`,
          notify: true,
          req,
        });
      }
    }

    const [artistProfile, artistUser, labelProfile] = await Promise.all([
      ArtistProfile.findOne({ user: submission.artist }).lean(),
      User.findById(submission.artist).select('name email'),
      isLabel ? getLabelProfile(req.user._id) : null,
    ]);

    let reviewsForViewer;
    if (isAdmin) {
      reviewsForViewer = await Review.find({ submission: submission._id })
        .populate('label', 'name email role')
        .lean();
    } else if (isLabel) {
      const own = await Review.findOne({ submission: submission._id, label: req.user._id }).lean();
      reviewsForViewer = own ? [own] : [];
    } else {
      // Artists see which labels are interested, but never a label's private notes.
      reviewsForViewer = await Review.find({
        submission: submission._id,
        state: { $in: [REVIEW_STATE.INTERESTED, REVIEW_STATE.SHORTLISTED] },
      })
        .populate('label', 'name')
        .lean();
    }

    const canListen = await canListenToSubmission(req.user, submission);

    res.json({
      submission: toSubmissionDTO(submission.toObject(), {
        song: submission.song,
        artist: artistProfile ? toArtistDTO(artistProfile, artistUser) : null,
        includePrivateSong: true,
        viewerReview: isLabel
          ? toReviewDTO(reviewsForViewer.find((r) => String(r.label?._id ?? r.label) === String(req.user._id)))
          : null,
      }),
      reviews: reviewsForViewer.map((review) => ({
        ...toReviewDTO(review),
        note: isAdmin || isLabel ? review.note : '',
        rating: isAdmin || isLabel ? review.rating : undefined,
      })),
      permissions: {
        isOwner,
        isAdmin,
        canListen,
        canReview: isLabel && (labelProfile?.verified || false),
        canWithdraw:
          isOwner &&
          DISCOVERABLE_STATUSES.includes(submission.status) &&
          submission.interestCount === 0,
      },
      labelProfile: labelProfile ? toLabelDTO(labelProfile, req.user, { includeContact: true }) : null,
    });
  }),
);

const reviewSchema = z.object({
  state: z.enum([REVIEW_STATE.SHORTLISTED, REVIEW_STATE.REJECTED, REVIEW_STATE.INTERESTED]),
  rating: z.coerce.number().min(1).max(5).nullable().optional(),
  note: z.string().trim().max(1500).optional(),
});

/** Label review decision. Only verified labels may act. */
router.post(
  '/:id/review',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(reviewSchema, req.body);

    const labelProfile = await getLabelProfile(req.user._id);
    const settings = await getSettings();
    if (settings.requireLabelVerification && !labelProfile?.verified) {
      throw forbidden('Your label must be verified before you can review submissions.');
    }

    const submission = await Submission.findById(id);
    if (!submission) throw notFound('Submission not found.');
    await assertCanEngage(req.user, submission);
    if (!DISCOVERABLE_STATUSES.includes(submission.status)) {
      throw conflict('This submission is closed for review.');
    }

    const review =
      (await Review.findOne({ submission: submission._id, label: req.user._id })) ||
      new Review({
        submission: submission._id,
        label: req.user._id,
        labelName: labelProfile?.labelName || req.user.name,
        firstViewedAt: new Date(),
      });

    review.state = data.state;
    if (data.rating !== undefined) review.rating = data.rating;
    if (data.note !== undefined) review.note = data.note;
    if (data.state === REVIEW_STATE.INTERESTED && !review.contactedAt) review.contactedAt = new Date();
    await review.save();
    await refreshSubmissionCounters(submission._id);

    const nextStatus =
      data.state === REVIEW_STATE.SHORTLISTED
        ? SUBMISSION_STATUS.SHORTLISTED
        : data.state === REVIEW_STATE.REJECTED
          ? SUBMISSION_STATUS.REJECTED
          : SUBMISSION_STATUS.LABEL_INTERESTED;

    await transitionStatus(submission, nextStatus, req.user, {
      note: `${labelProfile?.labelName || req.user.name}: ${data.state}`,
      req,
    });

    if (data.state === REVIEW_STATE.INTERESTED) {
      const conversation = await ensureConversation({
        labelUser: req.user,
        artistUserId: submission.artist,
        submission,
        labelName: labelProfile?.labelName || req.user.name,
        openingNote: data.note,
      });
      await createNotification({
        userId: submission.artist,
        type: NOTIFICATION_TYPE.INTEREST,
        title: `${labelProfile?.labelName || req.user.name} is interested in "${submission.title}"`,
        body: data.note ? data.note : 'Open the conversation to discuss next steps.',
        link: `/messages/${conversation._id}`,
        email: true,
      });
    }

    res.json({ review: toReviewDTO(review), status: submission.status });
  }),
);

async function ensureConversation({
  labelUser,
  artistUserId,
  submission,
  labelName,
  openingNote,
}) {
  let conversation = await Conversation.findOne({
    participants: { $all: [labelUser._id, artistUserId], $size: 2 },
    submission: submission._id,
  });
  if (!conversation) {
    conversation = await Conversation.create({
      participants: [labelUser._id, artistUserId],
      subject: `${labelName} · "${submission.title}"`,
      submission: submission._id,
      lastMessageAt: new Date(),
    });
  }
  const body =
    openingNote && openingNote.trim().length
      ? openingNote.trim()
      : `${labelName} has expressed interest in licensing or collaborating on "${submission.title}".`;
  const message = await Message.create({
    conversation: conversation._id,
    sender: labelUser._id,
    body,
    kind: 'text',
  });
  conversation.lastMessageAt = message.createdAt;
  conversation.lastMessagePreview = body.slice(0, 200);
  conversation.unread.set(String(artistUserId), (conversation.unread.get(String(artistUserId)) || 0) + 1);
  await conversation.save();
  return conversation;
}

/** Express interest without a full review note — same effect, quicker path. */
router.post(
  '/:id/interest',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(z.object({ message: z.string().trim().max(1500).optional() }), req.body);
    const labelProfile = await getLabelProfile(req.user._id);
    const settings = await getSettings();
    if (settings.requireLabelVerification && !labelProfile?.verified) {
      throw forbidden('Your label must be verified before expressing interest.');
    }
    const submission = await Submission.findById(id);
    if (!submission) throw notFound('Submission not found.');
    await assertCanEngage(req.user, submission);
    if (!DISCOVERABLE_STATUSES.includes(submission.status)) {
      throw conflict('This submission is closed.');
    }

    const review =
      (await Review.findOne({ submission: submission._id, label: req.user._id })) ||
      new Review({ submission: submission._id, label: req.user._id, labelName: labelProfile?.labelName });
    review.state = REVIEW_STATE.INTERESTED;
    review.contactedAt = new Date();
    if (data.message) review.note = data.message;
    await review.save();
    await refreshSubmissionCounters(submission._id);

    await transitionStatus(submission, SUBMISSION_STATUS.LABEL_INTERESTED, req.user, {
      note: `${labelProfile?.labelName || req.user.name} expressed interest`,
      req,
    });

    const conversation = await ensureConversation({
      labelUser: req.user,
      artistUserId: submission.artist,
      submission,
      labelName: labelProfile?.labelName || req.user.name,
      openingNote: data.message,
    });

    await createNotification({
      userId: submission.artist,
      type: NOTIFICATION_TYPE.INTEREST,
      title: `${labelProfile?.labelName || req.user.name} is interested in "${submission.title}"`,
      body: data.message || 'A label wants to talk about your track.',
      link: `/messages/${conversation._id}`,
      email: true,
    });

    res.status(201).json({
      message: 'Interest recorded. A conversation has been opened with the artist.',
      conversationId: String(conversation._id),
    });
  }),
);

/** Artist withdraws a submission. Blocked once a label has engaged. */
router.post(
  '/:id/withdraw',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const submission = await Submission.findOne({ _id: id, artist: req.user._id });
    if (!submission) throw notFound('Submission not found.');
    if (submission.status === SUBMISSION_STATUS.CLOSED) {
      throw conflict('This submission is already closed.');
    }
    if (submission.interestCount > 0) {
      throw conflict('A label has already expressed interest. Continue in Messages instead.');
    }
    submission.closedReason = 'Withdrawn by artist';
    await transitionStatus(submission, SUBMISSION_STATUS.CLOSED, req.user, {
      note: 'Withdrawn by artist',
      notify: false,
      req,
    });
    res.json({ submission: toSubmissionDTO(submission.toObject()) });
  }),
);

/** Manual status override — admin only, still bounded by the transition map. */
router.patch(
  '/:id/status',
  authenticate,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(
      z.object({ status: z.enum(Object.values(SUBMISSION_STATUS)), note: z.string().trim().max(500).optional() }),
      req.body,
    );
    const submission = await Submission.findById(id);
    if (!submission) throw notFound('Submission not found.');
    await transitionStatus(submission, data.status, req.user, { note: data.note || '', req });
    res.json({ submission: toSubmissionDTO(submission.toObject()) });
  }),
);

export default router;
