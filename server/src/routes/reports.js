import { Router } from 'express';
import { z } from 'zod';
import Report from '../models/Report.js';
import Submission from '../models/Submission.js';
import Song from '../models/Song.js';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { REPORT_REASON_VALUES } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { paginated, parsePagination } from '../utils/pagination.js';
import { objectId, parseSchema } from '../utils/validation.js';
import { toReportDTO } from '../services/serializers.js';
import { recordAudit } from '../services/audit.js';
import { createNotification } from '../services/notifications.js';

const router = Router();

const MODELS = {
  song: Song,
  submission: Submission,
  user: User,
  message: Message,
};

router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({
        targetType: z.enum(['song', 'submission', 'user', 'message']),
        targetId: objectId,
        reason: z.enum(REPORT_REASON_VALUES),
        details: z.string().trim().max(2000).optional(),
      }),
      req.body,
    );

    const Model = MODELS[data.targetType];
    const exists = await Model.exists({ _id: data.targetId });
    if (!exists) throw notFound('The item you are reporting no longer exists.');

    const duplicate = await Report.exists({
      reporter: req.user._id,
      targetType: data.targetType,
      targetId: data.targetId,
      status: { $in: ['open', 'reviewing'] },
    });
    if (duplicate) throw badRequest('You have already reported this item. Our team is on it.');

    const report = await Report.create({
      reporter: req.user._id,
      targetType: data.targetType,
      targetId: data.targetId,
      reason: data.reason,
      details: data.details || '',
    });

    await recordAudit(req, {
      action: 'report.created',
      entityType: 'Report',
      entityId: report._id,
      meta: { targetType: data.targetType, targetId: data.targetId, reason: data.reason },
    });

    await createNotification({
      userId: req.user._id,
      type: 'system',
      title: 'Report received',
      body: 'Thank you — our moderation team will review this shortly.',
      link: '/notifications',
    });

    res.status(201).json({ report: toReportDTO(report) });
  }),
);

router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
    const [items, total] = await Promise.all([
      Report.find({ reporter: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Report.countDocuments({ reporter: req.user._id }),
    ]);
    res.json({ ...paginated(items.map(toReportDTO), total, { page, limit }) });
  }),
);

export default router;
