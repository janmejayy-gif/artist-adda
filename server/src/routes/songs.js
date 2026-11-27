import { Router } from 'express';
import { z } from 'zod';
import Song, { COPYRIGHT_DECLARATION_VERSION } from '../models/Song.js';
import Submission from '../models/Submission.js';
import { ROLES, SUBMISSION_STATUS } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  uploadAudio,
  uploadImage,
  uploadLyrics,
  toStoredFile,
  discardUpload,
} from '../middleware/upload.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { objectId, parseSchema, genreEnum, languageEnum } from '../utils/validation.js';
import { toSongDTO, media } from '../services/serializers.js';
import { assertCanViewSubmission } from '../services/access.js';
import { recordAudit } from '../services/audit.js';

const router = Router();

const lyricsSchema = z.object({
  text: z.string().max(20000).optional(),
});

const creditsSchema = z
  .object({
    composer: z.string().trim().max(200).optional(),
    lyricist: z.string().trim().max(200).optional(),
    producer: z.string().trim().max(200).optional(),
    mixingEngineer: z.string().trim().max(200).optional(),
    masteringEngineer: z.string().trim().max(200).optional(),
  })
  .partial();

const collaboratorSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(80).default('co-writer'),
  splitPercent: z.coerce.number().min(0).max(100).default(0),
});

const copyrightSchema = z.object({
  isOriginal: z.boolean(),
  ownsRights: z.boolean(),
  containsSamples: z.boolean().default(false),
  sampleDetails: z.string().trim().max(1000).optional(),
  acceptDeclaration: z.boolean().optional(),
});

const createSchema = z.object({
  title: z.string().trim().min(1, 'Give your song a title').max(160),
  description: z.string().trim().max(2000).optional(),
  genre: genreEnum,
  language: languageEnum,
  durationSec: z.coerce.number().min(0).max(18000).optional(),
  lyricsText: z.string().max(20000).optional(),
  credits: creditsSchema.optional(),
  collaborators: z.array(collaboratorSchema).max(10).optional(),
  copyright: copyrightSchema.optional(),
});

const updateSchema = createSchema.partial().extend({
  coverUrl: z.string().optional(),
  lyricsText: z.string().max(20000).optional(),
});

function applyCopyright(song, copyright) {
  if (!copyright) return;
  if (copyright.acceptDeclaration && !(copyright.isOriginal && copyright.ownsRights)) {
    throw badRequest(
      'You can only accept the declaration if the work is original and you hold the rights.',
    );
  }
  song.copyright.isOriginal = copyright.isOriginal;
  song.copyright.ownsRights = copyright.ownsRights;
  song.copyright.containsSamples = Boolean(copyright.containsSamples);
  if (copyright.sampleDetails !== undefined) song.copyright.sampleDetails = copyright.sampleDetails;
  if (copyright.acceptDeclaration) {
    song.copyright.declarationAcceptedAt = new Date();
    song.copyright.declarationVersion = COPYRIGHT_DECLARATION_VERSION;
  }
}

/** Artist portfolio of songs (drafts included). */
router.get(
  '/mine',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const songs = await Song.find({ artist: req.user._id, isDeleted: false }).sort({ createdAt: -1 });
    const submissions = await Submission.find({
      song: { $in: songs.map((song) => song._id) },
    }).select('song status submittedAt title');
    const bySong = Object.fromEntries(submissions.map((sub) => [String(sub.song), sub]));

    res.json({
      items: songs.map((song) => {
        const submission = bySong[String(song._id)];
        return {
          ...toSongDTO(song),
          submission: submission
            ? {
                id: String(submission._id),
                status: submission.status,
                submittedAt: submission.submittedAt,
              }
            : null,
        };
      }),
    });
  }),
);

router.post(
  '/',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const data = parseSchema(createSchema, req.body);
    const song = new Song({
      artist: req.user._id,
      title: data.title,
      description: data.description || '',
      genre: data.genre,
      language: data.language,
      durationSec: data.durationSec || 0,
      lyricsText: data.lyricsText || '',
      credits: data.credits || {},
      collaborators: data.collaborators || [],
    });
    applyCopyright(song, data.copyright);
    await song.save();

    await recordAudit(req, { action: 'song.created', entityType: 'Song', entityId: song._id });
    res.status(201).json({ song: toSongDTO(song) });
  }),
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const song = await Song.findOne({ _id: id, isDeleted: false });
    if (!song) throw notFound('Song not found.');

    if (String(song.artist) !== String(req.user._id) && req.user.role !== ROLES.ADMIN) {
      // Labels reach a song through a submission they are allowed to review.
      // Every other role gets a plain 404 so the API never confirms existence.
      if (req.user.role !== ROLES.LABEL) throw notFound('Song not found.');

      const submission = await Submission.findOne({
        song: song._id,
        status: { $ne: SUBMISSION_STATUS.CLOSED },
      });
      if (!submission) throw notFound('Song not found.');
      await assertCanViewSubmission(req.user, submission);
      return res.json({
        song: toSongDTO(song, { includePrivate: false }),
        submissionId: String(submission._id),
      });
    }

    const submission = await Submission.findOne({ song: song._id, status: { $ne: SUBMISSION_STATUS.CLOSED } })
      .select('_id status')
      .lean();

    return res.json({
      song: toSongDTO(song),
      submission: submission
        ? { id: String(submission._id), status: submission.status }
        : null,
    });
  }),
);

router.patch(
  '/:id',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(updateSchema, req.body);
    const song = await Song.findOne({ _id: id, artist: req.user._id, isDeleted: false });
    if (!song) throw notFound('Song not found.');

    const openSubmission = await Submission.exists({
      song: song._id,
      status: { $in: [
        SUBMISSION_STATUS.SUBMITTED,
        SUBMISSION_STATUS.UNDER_REVIEW,
        SUBMISSION_STATUS.SHORTLISTED,
        SUBMISSION_STATUS.LABEL_INTERESTED,
        SUBMISSION_STATUS.NEGOTIATION,
      ] },
    });
    if (openSubmission) {
      // Metadata stays editable, but the rights declaration is locked once a
      // label is reviewing so terms cannot shift under them.
      if (data.copyright) {
        throw conflict('The rights declaration is locked while a submission is under review.');
      }
    }

    for (const field of ['title', 'description', 'genre', 'language', 'durationSec', 'lyricsText']) {
      if (data[field] !== undefined) song[field] = data[field];
    }
    if (data.credits) song.credits = { ...song.credits.toObject?.() ?? song.credits, ...data.credits };
    if (data.collaborators) song.collaborators = data.collaborators;
    applyCopyright(song, data.copyright);

    await song.save();

    // Keep the denormalised submission fields in sync for label search.
    if (openSubmission) {
      await Submission.updateOne(
        { song: song._id, status: { $ne: SUBMISSION_STATUS.CLOSED } },
        { $set: { title: song.title, genre: song.genre, language: song.language } },
      );
    }

    res.json({ song: toSongDTO(song) });
  }),
);

function audioHandler(version) {
  return asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const song = await Song.findOne({ _id: id, artist: req.user._id, isDeleted: false });
    if (!song) {
      discardUpload(req.file);
      throw notFound('Song not found.');
    }
    if (!req.file) throw badRequest('Choose an audio file to upload.');
    try {
      song.audio[version] = toStoredFile(req.file);
      // A demo upload gives us a first estimate of duration; the exact value
      // comes from the client when it can read it.
      const durationHeader = Number(req.body?.durationSec);
      if (Number.isFinite(durationHeader) && durationHeader > 0) song.durationSec = durationHeader;
      await song.save();
      await recordAudit(req, {
        action: `song.${version}_uploaded`,
        entityType: 'Song',
        entityId: song._id,
        meta: { size: req.file.size, mime: req.file.mimetype },
      });
      res.status(201).json({
        audio: toSongDTO(song).audio,
        streamUrl: media.songAudio(song._id, version),
      });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  });
}

router.post(
  '/:id/audio/demo',
  authenticate,
  requireRole(ROLES.ARTIST),
  uploadAudio('audio'),
  audioHandler('demo'),
);

router.post(
  '/:id/audio/final',
  authenticate,
  requireRole(ROLES.ARTIST),
  uploadAudio('audio'),
  audioHandler('final'),
);

router.post(
  '/:id/cover',
  authenticate,
  requireRole(ROLES.ARTIST),
  uploadImage('image', 'covers'),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    if (!req.file) throw badRequest('Choose an image to upload.');
    const song = await Song.findOne({ _id: id, artist: req.user._id, isDeleted: false });
    if (!song) {
      discardUpload(req.file);
      throw notFound('Song not found.');
    }
    try {
      song.cover = toStoredFile(req.file);
      await song.save();
      res.status(201).json({ coverUrl: media.songCover(song._id, song.cover) });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  }),
);

router.post(
  '/:id/lyrics',
  authenticate,
  requireRole(ROLES.ARTIST),
  uploadLyrics('lyrics'),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    if (!req.file) throw badRequest('Choose a lyrics file to upload.');
    const song = await Song.findOne({ _id: id, artist: req.user._id, isDeleted: false });
    if (!song) {
      discardUpload(req.file);
      throw notFound('Song not found.');
    }
    try {
      song.lyricsFile = toStoredFile(req.file);
      await song.save();
      res.status(201).json({ lyricsFileUrl: media.songLyrics(song._id) });
    } catch (error) {
      discardUpload(req.file);
      throw error;
    }
  }),
);

router.put(
  '/:id/lyrics',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(lyricsSchema, req.body);
    const song = await Song.findOne({ _id: id, artist: req.user._id, isDeleted: false });
    if (!song) throw notFound('Song not found.');
    song.lyricsText = data.text ?? '';
    await song.save();
    res.json({ lyricsText: song.lyricsText });
  }),
);

router.delete(
  '/:id',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const song = await Song.findOne({ _id: id, artist: req.user._id, isDeleted: false });
    if (!song) throw notFound('Song not found.');

    const open = await Submission.exists({ song: song._id, isOpen: true });
    if (open) throw conflict('Withdraw the submission before deleting this song.');

    song.isDeleted = true;
    await song.save();
    await recordAudit(req, { action: 'song.deleted', entityType: 'Song', entityId: song._id });
    res.json({ message: 'Song deleted.' });
  }),
);

export default router;
