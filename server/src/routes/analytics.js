import { Router } from 'express';
import Submission from '../models/Submission.js';
import Review from '../models/Review.js';
import Proposal from '../models/Proposal.js';
import Agreement from '../models/Agreement.js';
import { ROLES } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

const monthlyBy = (dateField, match) => [
  { $match: match },
  { $group: { _id: { $dateToString: { format: '%Y-%m', date: dateField } }, count: { $sum: 1 } } },
  { $sort: { _id: 1 } },
];

/** Artist-facing: how their catalogue is performing with labels. */
router.get(
  '/artist',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const artistId = req.user._id;

    const [submissions, byStatus, monthly, profileViews] = await Promise.all([
      Submission.find({ artist: artistId })
        .sort({ submittedAt: -1 })
        .limit(50)
        .select('title genre language status views listenCount interestCount shortlistCount submittedAt song')
        .lean(),
      Submission.aggregate([
        { $match: { artist: artistId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Submission.aggregate(monthlyBy('$submittedAt', { artist: artistId })),
      Submission.aggregate([
        { $match: { artist: artistId } },
        {
          $group: {
            _id: null,
            views: { $sum: '$views' },
            listens: { $sum: '$listenCount' },
            interests: { $sum: '$interestCount' },
            shortlists: { $sum: '$shortlistCount' },
          },
        },
      ]),
    ]);

    const statusCounts = Object.fromEntries(byStatus.map((row) => [row._id, row.count]));
    const totals = profileViews[0] || { views: 0, listens: 0, interests: 0, shortlists: 0 };

    res.json({
      totals: {
        submissions: submissions.length,
        labelViews: totals.views || 0,
        listens: totals.listens || 0,
        interests: totals.interests || 0,
        shortlists: totals.shortlists || 0,
      },
      statusCounts,
      monthlySubmissions: monthly.map((row) => ({ month: row._id, count: row.count })),
      submissions: submissions.map((item) => ({
        id: String(item._id),
        title: item.title,
        genre: item.genre,
        language: item.language,
        status: item.status,
        submittedAt: item.submittedAt,
        views: item.views,
        listens: item.listenCount,
        interests: item.interestCount,
        shortlists: item.shortlistCount,
      })),
    });
  }),
);

/** Label-facing: review throughput and pipeline. */
router.get(
  '/label',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const labelId = req.user._id;

    const [byState, reviews, proposalCounts, agreements, monthly, reviewedGenres, avgRating] =
      await Promise.all([
        Review.aggregate([{ $match: { label: labelId } }, { $group: { _id: '$state', count: { $sum: 1 } } }]),
        Review.find({ label: labelId }).sort({ updatedAt: -1 }).limit(12).lean(),
        Proposal.aggregate([
          { $match: { label: labelId } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Agreement.find({ label: labelId }).sort({ createdAt: -1 }).limit(10).lean(),
        Review.aggregate(monthlyBy('$createdAt', { label: labelId })),
        Review.aggregate([
          { $match: { label: labelId } },
          { $lookup: { from: 'submissions', localField: 'submission', foreignField: '_id', as: 'sub' } },
          { $unwind: '$sub' },
          { $group: { _id: '$sub.genre', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
        ]),
        Review.aggregate([
          { $match: { label: labelId, rating: { $ne: null } } },
          { $group: { _id: null, avg: { $avg: '$rating' } } },
        ]),
      ]);

    const stateCounts = Object.fromEntries(byState.map((row) => [row._id, row.count]));
    const proposalState = Object.fromEntries(proposalCounts.map((row) => [row._id, row.count]));

    const submissionIds = reviews.map((review) => review.submission);
    const titles = await Submission.find({ _id: { $in: submissionIds } }).select('title').lean();
    const titleById = Object.fromEntries(titles.map((item) => [String(item._id), item.title]));

    res.json({
      totals: {
        reviewed: Object.values(stateCounts).reduce((sum, value) => sum + value, 0),
        shortlisted: stateCounts.shortlisted || 0,
        interested: stateCounts.interested || 0,
        rejected: stateCounts.rejected || 0,
        proposals: Object.values(proposalState).reduce((sum, value) => sum + value, 0),
        activeProposals: (proposalState.proposed || 0) + (proposalState.countered || 0),
        agreements: agreements.length,
        avgRating: avgRating[0]?.avg ? Number(avgRating[0].avg.toFixed(2)) : null,
      },
      monthlyActivity: monthly.map((row) => ({ month: row._id, count: row.count })),
      genreInterest: reviewedGenres.map((row) => ({ genre: row._id, count: row.count })),
      recentReviews: reviews.map((review) => ({
        id: String(review._id),
        submissionId: String(review.submission),
        title: titleById[String(review.submission)] || '',
        state: review.state,
        rating: review.rating,
        updatedAt: review.updatedAt,
      })),
    });
  }),
);

export default router;
