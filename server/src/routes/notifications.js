import { Router } from 'express';
import Notification from '../models/Notification.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { paginated, parsePagination } from '../utils/pagination.js';

const router = Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = { user: req.user._id };
    if (req.query.unread === 'true') filter.read = false;

    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);

    res.json({
      ...paginated(
        items.map((item) => ({
          id: String(item._id),
          type: item.type,
          title: item.title,
          body: item.body,
          link: item.link,
          read: item.read,
          createdAt: item.createdAt,
        })),
        total,
        { page, limit },
      ),
      unread,
    });
  }),
);

router.get(
  '/unread-count',
  authenticate,
  asyncHandler(async (req, res) => {
    const unread = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ unread });
  }),
);

router.post(
  '/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { read: true } });
    const unread = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ ok: true, unread });
  }),
);

router.post(
  '/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
    res.json({ ok: true, unread: 0 });
  }),
);

export default router;
