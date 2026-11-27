import fs from 'node:fs';
import { Router } from 'express';
import mongoose from 'mongoose';
import Song from '../models/Song.js';
import Submission from '../models/Submission.js';
import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import User from '../models/User.js';
import { ROLES } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { resolveStoredPath } from '../middleware/upload.js';
import { forbidden, notFound } from '../utils/httpError.js';
import { assertCanListen } from '../services/access.js';

const router = Router();

function sendStoredFile(res, file, { cacheSeconds = 3600, downloadName } = {}) {
  const absolute = resolveStoredPath(file.path);
  if (!fs.existsSync(absolute)) throw notFound('That file is no longer available.');

  res.setHeader('Content-Type', file.mime || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Cache-Control',
    cacheSeconds > 0 ? `private, max-age=${cacheSeconds}` : 'private, no-store',
  );
  if (downloadName) {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${downloadName.replace(/["\\]/g, '')}"`,
    );
  }
  return res.sendFile(absolute);
}

/** Public avatars. */
router.get(
  '/avatar/:userId',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.userId)) throw notFound('Not found.');
    const user = await User.findById(req.params.userId).select('avatar');
    if (!user?.avatar?.path) throw notFound('No avatar set.');
    sendStoredFile(res, user.avatar, { cacheSeconds: 86_400 });
  }),
);

router.get(
  '/artist/:profileId/cover',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.profileId)) throw notFound('Not found.');
    const profile = await ArtistProfile.findById(req.params.profileId).select('cover');
    if (!profile?.cover?.path) throw notFound('No cover image set.');
    sendStoredFile(res, profile.cover, { cacheSeconds: 86_400 });
  }),
);

router.get(
  '/label/:profileId/logo',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.profileId)) throw notFound('Not found.');
    const profile = await LabelProfile.findById(req.params.profileId).select('logo');
    if (!profile?.logo?.path) throw notFound('No logo set.');
    sendStoredFile(res, profile.logo, { cacheSeconds: 86_400 });
  }),
);

/** Verification documents are private to the platform team. */
router.get(
  '/label/:profileId/verification',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user.role !== ROLES.ADMIN) throw forbidden('Only the platform team can open verification documents.');
    if (!mongoose.isValidObjectId(req.params.profileId)) throw notFound('Not found.');
    const profile = await LabelProfile.findById(req.params.profileId).select('verificationDocument');
    if (!profile?.verificationDocument?.path) throw notFound('No document uploaded.');
    sendStoredFile(res, profile.verificationDocument, {
      cacheSeconds: 0,
      downloadName: profile.verificationDocument.originalName || 'verification-document',
    });
  }),
);

router.get(
  '/song/:songId/cover',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.songId)) throw notFound('Not found.');
    const song = await Song.findOne({ _id: req.params.songId, isDeleted: false }).select('cover');
    if (!song?.cover?.path) throw notFound('No cover art set.');
    sendStoredFile(res, song.cover, { cacheSeconds: 86_400 });
  }),
);

/**
 * Audio streaming. Access is re-checked on every request — a URL on its own is
 * never enough — and range requests are supported so seeking works.
 */
router.get(
  '/song/:songId/:kind',
  authenticate,
  asyncHandler(async (req, res) => {
    const { songId, kind } = req.params;
    if (!['demo', 'final'].includes(kind)) throw notFound('Unknown audio version.');
    if (!mongoose.isValidObjectId(songId)) throw notFound('Not found.');

    const song = await Song.findOne({ _id: songId, isDeleted: false });
    if (!song) throw notFound('Song not found.');

    const isOwner = String(song.artist) === String(req.user._id);
    const isAdmin = req.user.role === ROLES.ADMIN;

    if (!isOwner && !isAdmin) {
      const submission = await Submission.findOne({ song: song._id }).sort({ createdAt: -1 });
      if (!submission) throw forbidden('This track is not available for review.');
      await assertCanListen(req.user, submission);

      const isStreamStart = !req.headers.range || /^bytes=0-/.test(req.headers.range);
      if (isStreamStart) {
        await Promise.all([
          Song.updateOne({ _id: song._id }, { $inc: { listenCount: 1 } }),
          Submission.updateOne({ _id: submission._id }, { $inc: { listenCount: 1 } }),
        ]);
      }
    }

    const file = song.audio?.[kind]?.path ? song.audio[kind] : song.audio?.demo;
    if (!file?.path) throw notFound('No audio has been uploaded for this song.');

    res.setHeader('X-Robots-Tag', 'noindex');
    sendStoredFile(res, file, { cacheSeconds: 0 });
  }),
);

/** Lyrics attachments (text lyrics are part of the song payload already). */
router.get(
  '/song/:songId/lyrics',
  authenticate,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.songId)) throw notFound('Not found.');
    const song = await Song.findOne({ _id: req.params.songId, isDeleted: false });
    if (!song?.lyricsFile?.path) throw notFound('No lyrics file uploaded.');

    if (String(song.artist) !== String(req.user._id) && req.user.role !== ROLES.ADMIN) {
      const submission = await Submission.findOne({ song: song._id }).sort({ createdAt: -1 });
      if (!submission) throw forbidden('Lyrics are not available.');
      await assertCanListen(req.user, submission);
    }

    sendStoredFile(res, song.lyricsFile, {
      cacheSeconds: 0,
      downloadName: song.lyricsFile.originalName || 'lyrics',
    });
  }),
);

export default router;
