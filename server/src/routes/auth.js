import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import Notification from '../models/Notification.js';
import { ROLES, USER_STATUS } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { signAccessToken } from '../utils/token.js';
import { badRequest, forbidden, unauthorized } from '../utils/httpError.js';
import {
  email as emailSchema,
  genreEnum,
  languageEnum,
  optionalUrl,
  parseSchema,
  password as passwordSchema,
} from '../utils/validation.js';
import { toArtistDTO, toLabelDTO, toUserDTO } from '../services/serializers.js';
import { getSettings } from '../services/settings.js';
import { recordAudit } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';

const router = Router();

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Tell us your name').max(120),
    email: emailSchema,
    password: passwordSchema,
    role: z.enum([ROLES.ARTIST, ROLES.LABEL]),
    stageName: z.string().trim().max(120).optional(),
    labelName: z.string().trim().max(160).optional(),
    labelType: z.enum(['independent', 'major', 'sublabel', 'distributor', 'publisher']).optional(),
    genres: z.array(genreEnum).max(8).optional(),
    languages: z.array(languageEnum).max(10).optional(),
    website: optionalUrl,
  })
  .superRefine((value, ctx) => {
    if (value.role === ROLES.ARTIST && !value.stageName && !value.name) {
      ctx.addIssue({ code: 'custom', path: ['stageName'], message: 'Add your artist name' });
    }
    if (value.role === ROLES.LABEL && !value.labelName) {
      ctx.addIssue({ code: 'custom', path: ['labelName'], message: 'Add your label name' });
    }
  });

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});

async function buildSession(user) {
  const [artistProfile, labelProfile] = await Promise.all([
    user.role === ROLES.ARTIST ? ArtistProfile.findOne({ user: user._id }) : null,
    user.role === ROLES.LABEL ? LabelProfile.findOne({ user: user._id }) : null,
  ]);
  const unreadNotifications = await Notification.countDocuments({ user: user._id, read: false });

  return {
    token: signAccessToken(user),
    user: toUserDTO(user, { includeEmail: true }),
    artist: toArtistDTO(artistProfile, user),
    label: toLabelDTO(labelProfile, user, { includeContact: true }),
    unreadNotifications,
  };
}

router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    if (!settings.allowRegistrations) {
      throw forbidden('New registrations are currently paused by the platform team.');
    }
    const data = parseSchema(registerSchema, req.body);

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      throw badRequest('An account with this email already exists. Try signing in instead.', [
        { field: 'email', message: 'Already registered' },
      ]);
    }

    const user = new User({
      name: data.name,
      email: data.email,
      role: data.role,
      status: USER_STATUS.ACTIVE,
    });
    await user.setPassword(data.password);
    await user.save();

    if (data.role === ROLES.ARTIST) {
      await ArtistProfile.create({
        user: user._id,
        stageName: data.stageName || data.name,
        genres: data.genres || [],
        languages: data.languages || [],
        socials: { website: data.website || '' },
      });
    } else {
      await LabelProfile.create({
        user: user._id,
        labelName: data.labelName || data.name,
        labelType: data.labelType || 'independent',
        contactEmail: data.email,
        website: data.website || '',
        genresOfInterest: data.genres || [],
        languagesOfInterest: data.languages || [],
      });
      await createNotification({
        userId: user._id,
        type: 'verification',
        title: 'Label account created — verification pending',
        body: 'Our team reviews every label before you can listen to submissions. You can complete your profile and browse in the meantime.',
        link: '/label/profile',
        email: true,
      });
    }

    await recordAudit(req, {
      action: 'auth.register',
      entityType: 'User',
      entityId: user._id,
      meta: { role: user.role },
    });

    res.status(201).json(await buildSession(user));
  }),
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = parseSchema(loginSchema, req.body);
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) throw unauthorized('Incorrect email or password.');

    const matches = await user.comparePassword(data.password);
    if (!matches) throw unauthorized('Incorrect email or password.');
    if (user.status === USER_STATUS.SUSPENDED) {
      throw forbidden(user.suspendedReason || 'This account is suspended.');
    }

    user.lastLoginAt = new Date();
    await user.save();

    await recordAudit(req, { action: 'auth.login', entityType: 'User', entityId: user._id });
    res.json(await buildSession(user));
  }),
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json(await buildSession(req.user));
  }),
);

router.patch(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({
        name: z.string().trim().min(2).max(120).optional(),
        phone: z.string().trim().max(32).optional(),
      }),
      req.body,
    );
    Object.assign(req.user, data);
    await req.user.save();
    res.json(await buildSession(req.user));
  }),
);

router.post(
  '/change-password',
  authenticate,
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema }),
      req.body,
    );
    const user = await User.findById(req.user._id).select('+passwordHash');
    const ok = await user.comparePassword(data.currentPassword);
    if (!ok) throw badRequest('Your current password is incorrect.');

    await user.setPassword(data.newPassword);
    await user.save();

    await recordAudit(req, { action: 'auth.password_changed', entityType: 'User', entityId: user._id });
    // tokenVersion changed, so mint a fresh token for this device.
    res.json({ message: 'Password updated.', token: signAccessToken(user) });
  }),
);

export default router;
