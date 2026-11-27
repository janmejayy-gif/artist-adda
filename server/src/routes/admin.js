import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import Song from '../models/Song.js';
import Submission from '../models/Submission.js';
import Review from '../models/Review.js';
import Proposal from '../models/Proposal.js';
import Agreement from '../models/Agreement.js';
import Report from '../models/Report.js';
import AuditLog from '../models/AuditLog.js';
import Notification from '../models/Notification.js';
import {
  ROLES,
  ROLE_VALUES,
  REPORT_STATUS_VALUES,
  SUBMISSION_STATUS,
  SUBMISSION_STATUS_VALUES,
  USER_STATUS,
} from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { escapeRegex, paginated, parsePagination } from '../utils/pagination.js';
import { objectId, parseSchema } from '../utils/validation.js';
import { toLabelDTO, toUserDTO } from '../services/serializers.js';
import { getSettings, updateSettings } from '../services/settings.js';
import { advanceStatus } from '../services/workflow.js';
import { createNotification } from '../services/notifications.js';
import { recordAudit } from '../services/audit.js';

const router = Router();
router.use(authenticate, requireRole(ROLES.ADMIN));

function monthKey() {
  return { $dateToString: { format: '%Y-%m', date: '$submittedAt' } };
}

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [
      usersByRole,
      suspended,
      songs,
      submissions,
      agreements,
      openReports,
      pendingLabels,
      statusBreakdown,
      monthly,
      genreBreakdown,
      topLabels,
      recentAudit,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments({ status: USER_STATUS.SUSPENDED }),
      Song.countDocuments({ isDeleted: false }),
      Submission.countDocuments({}),
      Agreement.countDocuments({ status: 'active' }),
      Report.countDocuments({ status: { $in: ['open', 'reviewing'] } }),
      LabelProfile.countDocuments({ verified: false }),
      Submission.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Submission.aggregate([
        { $match: { submittedAt: { $gte: new Date(Date.now() - 183 * 24 * 3600 * 1000) } } },
        { $group: { _id: monthKey(), count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Submission.aggregate([
        { $group: { _id: '$genre', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      Review.aggregate([
        { $group: { _id: '$label', reviews: { $sum: 1 }, shortlists: { $sum: { $cond: [{ $eq: ['$state', 'shortlisted'] }, 1, 0] } }, interests: { $sum: { $cond: [{ $eq: ['$state', 'interested'] }, 1, 0] } } } },
        { $sort: { reviews: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      ]),
      AuditLog.find().sort({ createdAt: -1 }).limit(12).lean(),
    ]);

    const roleCounts = Object.fromEntries(usersByRole.map((row) => [row._id, row.count]));
    const statusCounts = Object.fromEntries(statusBreakdown.map((row) => [row._id, row.count]));

    res.json({
      totals: {
        artists: roleCounts.artist || 0,
        labels: roleCounts.label || 0,
        admins: roleCounts.admin || 0,
        suspended,
        songs,
        submissions,
        agreements,
        openReports,
        pendingLabelVerifications: pendingLabels,
        reviews: await Review.countDocuments({}),
        proposals: await Proposal.countDocuments({}),
      },
      statusBreakdown: statusCounts,
      monthlySubmissions: monthly.map((row) => ({ month: row._id, count: row.count })),
      genreBreakdown: genreBreakdown.map((row) => ({ genre: row._id, count: row.count })),
      topLabels: topLabels.map((row) => ({
        labelId: String(row._id),
        name: row.user?.name || 'Unknown',
        reviews: row.reviews,
        shortlists: row.shortlists,
        interests: row.interests,
      })),
      recentAudit: recentAudit.map((entry) => ({
        id: String(entry._id),
        action: entry.action,
        actorRole: entry.actorRole,
        actorEmail: entry.actorEmail,
        entityType: entry.entityType,
        createdAt: entry.createdAt,
      })),
    });
  }),
);

const userQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  role: z.enum(ROLE_VALUES).optional(),
  status: z.enum(Object.values(USER_STATUS)).optional(),
  q: z.string().trim().max(120).optional(),
});

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const query = parseSchema(userQuerySchema, req.query);
    const filter = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const [artistProfiles, labelProfiles] = await Promise.all([
      ArtistProfile.find({ user: { $in: users.map((u) => u._id) } }).select('user stageName').lean(),
      LabelProfile.find({ user: { $in: users.map((u) => u._id) } })
        .select('user labelName verified')
        .lean(),
    ]);
    const artistByUser = Object.fromEntries(artistProfiles.map((p) => [String(p.user), p]));
    const labelByUser = Object.fromEntries(labelProfiles.map((p) => [String(p.user), p]));

    res.json({
      ...paginated(
        users.map((user) => ({
          ...toUserDTO(user, { includeEmail: true }),
          profile: artistByUser[String(user._id)]
            ? { kind: 'artist', name: artistByUser[String(user._id)].stageName }
            : labelByUser[String(user._id)]
              ? {
                  kind: 'label',
                  name: labelByUser[String(user._id)].labelName,
                  verified: labelByUser[String(user._id)].verified,
                }
              : null,
          suspendedReason: user.suspendedReason,
        })),
        total,
        query,
      ),
    });
  }),
);

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(
      z.object({
        status: z.enum(Object.values(USER_STATUS)).optional(),
        role: z.enum(ROLE_VALUES).optional(),
        reason: z.string().trim().max(500).optional(),
      }),
      req.body,
    );

    const user = await User.findById(id);
    if (!user) throw notFound('User not found.');
    if (String(user._id) === String(req.user._id) && data.status === USER_STATUS.SUSPENDED) {
      throw badRequest('You cannot suspend your own admin account.');
    }
    if (String(user._id) === String(req.user._id) && data.role && data.role !== ROLES.ADMIN) {
      throw badRequest('You cannot remove your own admin role.');
    }
    if (user.role === ROLES.ADMIN && data.status === USER_STATUS.SUSPENDED) {
      const otherAdmins = await User.countDocuments({
        role: ROLES.ADMIN,
        status: USER_STATUS.ACTIVE,
        _id: { $ne: user._id },
      });
      if (otherAdmins === 0) throw badRequest('At least one active admin must remain.');
    }

    if (data.status) {
      user.status = data.status;
      user.suspendedReason = data.status === USER_STATUS.SUSPENDED ? data.reason || 'Suspended by admin' : '';
      if (data.status === USER_STATUS.SUSPENDED) user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    if (data.role && data.role !== user.role) {
      user.role = data.role;
      // The role decides which profile the account is driven by. Without this
      // the user lands in a role whose profile does not exist and every
      // /labels/me or /artists/me call 404s for good.
      if (data.role === ROLES.LABEL) {
        await LabelProfile.findOneAndUpdate(
          { user: user._id },
          {
            $setOnInsert: {
              user: user._id,
              labelName: user.name,
              labelType: 'independent',
              contactEmail: user.email,
              verified: false,
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
      } else if (data.role === ROLES.ARTIST) {
        await ArtistProfile.findOneAndUpdate(
          { user: user._id },
          { $setOnInsert: { user: user._id, stageName: user.name } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
      }
    }
    await user.save();

    await recordAudit(req, {
      action: 'admin.user.updated',
      entityType: 'User',
      entityId: user._id,
      meta: data,
    });

    await createNotification({
      userId: user._id,
      type: 'system',
      title:
        data.status === USER_STATUS.SUSPENDED
          ? 'Your account has been suspended'
          : 'Your account was updated by the platform team',
      body: data.reason || 'Contact support if you have questions.',
      link: '/notifications',
    });

    res.json({ user: toUserDTO(user, { includeEmail: true }) });
  }),
);

router.get(
  '/labels',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
    const filter = {};
    if (req.query.verified === 'true') filter.verified = true;
    if (req.query.verified === 'false') filter.verified = false;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
      filter.$or = [{ labelName: rx }, { about: rx }];
    }

    const [labels, total] = await Promise.all([
      LabelProfile.find(filter)
        .sort({ verified: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email status'),
      LabelProfile.countDocuments(filter),
    ]);

    res.json({
      ...paginated(labels.map((label) => toLabelDTO(label, label.user, { includeContact: true })), total, {
        page,
        limit,
      }),
    });
  }),
);

router.post(
  '/labels/:id/verify',
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(
      z.object({ verified: z.boolean(), note: z.string().trim().max(500).optional() }),
      req.body,
    );
    const profile = await LabelProfile.findById(id).populate('user', 'name email');
    if (!profile) throw notFound('Label not found.');

    profile.verified = data.verified;
    profile.verificationNote = data.note || (data.verified ? 'Verified by the platform team.' : 'Verification declined.');
    profile.verifiedAt = data.verified ? new Date() : null;
    profile.verifiedBy = data.verified ? req.user._id : null;
    await profile.save();

    await recordAudit(req, {
      action: data.verified ? 'admin.label.verified' : 'admin.label.unverified',
      entityType: 'LabelProfile',
      entityId: profile._id,
      meta: { note: profile.verificationNote },
    });

    await createNotification({
      userId: profile.user._id,
      type: 'verification',
      title: data.verified ? 'Your label is verified' : 'Label verification update',
      body: data.verified
        ? 'You can now browse submissions, listen to audio and send proposals.'
        : profile.verificationNote,
      link: '/label/profile',
      email: true,
    });

    res.json({ profile: toLabelDTO(profile, profile.user, { includeContact: true }) });
  }),
);

const adminSubmissionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(SUBMISSION_STATUS_VALUES).optional(),
  q: z.string().trim().max(120).optional(),
});

router.get(
  '/submissions',
  asyncHandler(async (req, res) => {
    const query = parseSchema(adminSubmissionQuerySchema, req.query);
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ title: rx }, { artistStageName: rx }];
    }

    const [items, total] = await Promise.all([
      Submission.find(filter)
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('song', 'title genre language audio cover')
        .lean(),
      Submission.countDocuments(filter),
    ]);

    res.json({
      ...paginated(
        items.map((item) => ({
          id: String(item._id),
          title: item.title,
          genre: item.genre,
          language: item.language,
          category: item.category,
          status: item.status,
          visibility: item.visibility,
          artistStageName: item.artistStageName,
          artistUserId: String(item.artist),
          submittedAt: item.submittedAt,
          isModerated: item.isModerated,
          stats: { views: item.views, interests: item.interestCount, shortlists: item.shortlistCount },
          hasAudio: Boolean(item.song?.audio?.demo?.path || item.song?.audio?.final?.path),
        })),
        total,
        { page, limit },
      ),
    });
  }),
);

/** Platform moderation: approve (clears a flag) or reject (removes from review). */
router.post(
  '/submissions/:id/moderate',
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(
      z.object({
        action: z.enum(['approve', 'reject']),
        note: z.string().trim().max(500).optional(),
      }),
      req.body,
    );

    const submission = await Submission.findById(id);
    if (!submission) throw notFound('Submission not found.');

    if (data.action === 'approve') {
      submission.isModerated = true;
      submission.moderationNote = data.note || 'Approved by the platform team.';
      await submission.save();
      await createNotification({
        userId: submission.artist,
        type: 'submission_update',
        title: `"${submission.title}" passed moderation`,
        body: 'Your submission is live in label discovery.',
        link: `/artist/submissions/${submission._id}`,
      });
    } else {
      if (submission.status === SUBMISSION_STATUS.CLOSED) {
        throw conflict('This submission is already closed.');
      }
      submission.moderationNote = data.note || 'Removed by the platform team.';
      submission.isModerated = false;
      // Rejection must work from any open status, including NEGOTIATION, which
      // cannot jump straight to REJECTED.
      await advanceStatus(submission, SUBMISSION_STATUS.REJECTED, req.user, {
        note: submission.moderationNote,
        req,
      });
    }

    await recordAudit(req, {
      action: `admin.submission.${data.action}`,
      entityType: 'Submission',
      entityId: submission._id,
      meta: { note: data.note || '' },
    });

    res.json({ ok: true, status: submission.status, note: submission.moderationNote });
  }),
);

const adminReportQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(REPORT_STATUS_VALUES).optional(),
});

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const query = parseSchema(adminReportQuerySchema, req.query);
    const { page, limit } = query;
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status) filter.status = query.status;

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('reporter', 'name email role'),
      Report.countDocuments(filter),
    ]);

    res.json({
      ...paginated(
        reports.map((report) => ({
          id: String(report._id),
          targetType: report.targetType,
          targetId: String(report.targetId),
          reason: report.reason,
          details: report.details,
          status: report.status,
          resolutionNote: report.resolutionNote,
          createdAt: report.createdAt,
          reporter: report.reporter
            ? { name: report.reporter.name, email: report.reporter.email, role: report.reporter.role }
            : null,
        })),
        total,
        { page, limit },
      ),
    });
  }),
);

router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(
      z.object({
        status: z.enum(REPORT_STATUS_VALUES),
        resolutionNote: z.string().trim().max(1000).optional(),
      }),
      req.body,
    );
    const report = await Report.findById(id);
    if (!report) throw notFound('Report not found.');
    report.status = data.status;
    if (data.resolutionNote) report.resolutionNote = data.resolutionNote;
    if (['resolved', 'dismissed'].includes(data.status)) {
      report.handledBy = req.user._id;
      report.handledAt = new Date();
    }
    await report.save();

    await recordAudit(req, {
      action: 'admin.report.updated',
      entityType: 'Report',
      entityId: report._id,
      meta: { status: report.status },
    });

    await createNotification({
      userId: report.reporter,
      type: 'system',
      title: 'Your report was reviewed',
      body: `Status: ${report.status}. ${report.resolutionNote}`.trim(),
      link: '/notifications',
    });

    res.json({ ok: true, status: report.status });
  }),
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.json({ settings: await getSettings({ force: true }) });
  }),
);

router.patch(
  '/settings',
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({
        platformName: z.string().trim().min(1).max(80).optional(),
        tagline: z.string().trim().max(200).optional(),
        allowRegistrations: z.boolean().optional(),
        requireLabelVerification: z.boolean().optional(),
        allowPublicDiscovery: z.boolean().optional(),
        maxSubmissionsPerArtist: z.coerce.number().int().min(0).max(1000).optional(),
        supportEmail: z.string().trim().email().optional(),
        announcement: z.string().trim().max(500).optional(),
      }),
      req.body,
    );
    const settings = await updateSettings(data, req);
    res.json({ settings });
  }),
);

router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 30 });
    const filter = {};
    if (req.query.action) filter.action = new RegExp(`^${escapeRegex(String(req.query.action))}`);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      ...paginated(
        logs.map((log) => ({
          id: String(log._id),
          action: log.action,
          actorRole: log.actorRole,
          actorEmail: log.actorEmail,
          entityType: log.entityType,
          entityId: log.entityId ? String(log.entityId) : null,
          meta: log.meta,
          createdAt: log.createdAt,
        })),
        total,
        { page, limit },
      ),
    });
  }),
);

/** Send a platform-wide announcement into every active user's feed. */
router.post(
  '/notifications/broadcast',
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({
        title: z.string().trim().min(3).max(160),
        body: z.string().trim().max(1000).optional(),
        role: z.enum(ROLE_VALUES).optional(),
      }),
      req.body,
    );
    const filter = { status: USER_STATUS.ACTIVE };
    if (data.role) filter.role = data.role;
    const recipients = await User.find(filter).select('_id').lean();
    if (!recipients.length) throw badRequest('No recipients matched.');

    await Notification.insertMany(
      recipients.map((user) => ({
        user: user._id,
        type: 'system',
        title: data.title,
        body: data.body || '',
        link: '/notifications',
      })),
    );

    await recordAudit(req, {
      action: 'admin.broadcast',
      entityType: 'Notification',
      meta: { recipients: recipients.length, title: data.title },
    });

    res.status(201).json({ sent: recipients.length });
  }),
);

export default router;
