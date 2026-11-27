import Submission from '../models/Submission.js';
import Review from '../models/Review.js';
import Proposal from '../models/Proposal.js';
import {
  REVIEW_STATE,
  ROLES,
  STATUS_TRANSITIONS,
  SUBMISSION_STATUS,
  canTransition,
} from '../config/constants.js';
import { conflict, forbidden } from '../utils/httpError.js';
import { recordAudit } from './audit.js';
import { createNotification } from './notifications.js';

/** Recalculate the per-submission review counters from the Review collection. */
export async function refreshSubmissionCounters(submissionId) {
  const counts = await Review.aggregate([
    { $match: { submission: submissionId } },
    { $group: { _id: '$state', count: { $sum: 1 } } },
  ]);
  const byState = Object.fromEntries(counts.map((row) => [row._id, row.count]));

  await Submission.updateOne(
    { _id: submissionId },
    {
      $set: {
        shortlistCount: byState[REVIEW_STATE.SHORTLISTED] || 0,
        interestCount: byState[REVIEW_STATE.INTERESTED] || 0,
        rejectionCount: byState[REVIEW_STATE.REJECTED] || 0,
      },
    },
  );
}

const STATUS_NOTIFICATION_COPY = {
  [SUBMISSION_STATUS.UNDER_REVIEW]: 'A label has started reviewing your submission',
  [SUBMISSION_STATUS.SHORTLISTED]: 'Your submission was shortlisted',
  [SUBMISSION_STATUS.REJECTED]: 'A label passed on your submission',
  [SUBMISSION_STATUS.LABEL_INTERESTED]: 'A label has expressed interest',
  [SUBMISSION_STATUS.NEGOTIATION]: 'A deal is now under negotiation',
  [SUBMISSION_STATUS.CLOSED]: 'Your submission is closed',
};

/**
 * Single gate for every status change. Callers never assign `status` directly.
 * Enforces the transition map, records history, notifies the artist and writes
 * an audit entry.
 */
export async function transitionStatus(
  submission,
  nextStatus,
  actor,
  { note = '', notify = true, req = null } = {},
) {
  const current = submission.status;
  if (current === nextStatus) return submission;

  const isAdmin = actor?.role === ROLES.ADMIN;
  const isValid = canTransition(current, nextStatus);
  const adminReopen =
    isAdmin &&
    nextStatus === SUBMISSION_STATUS.UNDER_REVIEW &&
    [SUBMISSION_STATUS.REJECTED, SUBMISSION_STATUS.CLOSED].includes(current);

  if (!isValid && !adminReopen) {
    throw conflict(
      `A submission cannot move from ${current} to ${nextStatus}. Allowed: ${
        (STATUS_TRANSITIONS[current] || []).join(', ') || 'none'
      }.`,
      {
        from: current,
        to: nextStatus,
        allowed: STATUS_TRANSITIONS[current] || [],
      },
    );
  }

  if (isAdmin === false) {
    const artistOnlyStatuses = [SUBMISSION_STATUS.CLOSED];
    const isOwner = String(submission.artist) === String(actor?._id);
    if (artistOnlyStatuses.includes(nextStatus) && !isOwner) {
      throw forbidden('Only the artist can withdraw this submission.');
    }
  }

  submission.recordStatus(nextStatus, actor, note);
  await submission.save();

  await recordAudit(req, {
    action: `submission.${nextStatus.toLowerCase()}`,
    entityType: 'Submission',
    entityId: submission._id,
    meta: { from: current, to: nextStatus, note },
  });

  if (notify && String(submission.artist) !== String(actor?._id)) {
    const copy = STATUS_NOTIFICATION_COPY[nextStatus] || `Submission status updated to ${nextStatus}`;
    await createNotification({
      userId: submission.artist,
      type: 'submission_update',
      title: copy,
      body: note ? `"${submission.title}" — ${note}` : `"${submission.title}" moved from ${current} to ${nextStatus}.`,
      link: `/artist/submissions/${submission._id}`,
      email: true,
    });
  }

  return submission;
}

/** A song can only have one open submission at a time. */
export async function hasOpenSubmission(songId) {
  return Submission.exists({ song: songId, isOpen: true });
}

export async function openProposalCount(submissionId) {
  return Proposal.countDocuments({
    submission: submissionId,
    status: { $in: ['proposed', 'countered'] },
  });
}

export default { transitionStatus, refreshSubmissionCounters, hasOpenSubmission };
