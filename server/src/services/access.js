import ArtistProfile from '../models/ArtistProfile.js';
import LabelProfile from '../models/LabelProfile.js';
import Review from '../models/Review.js';
import { DISCOVERABLE_STATUSES, ROLES, VISIBILITY } from '../config/constants.js';
import { forbidden } from '../utils/httpError.js';
import { getSettings } from './settings.js';

export async function getArtistProfile(userId) {
  return ArtistProfile.findOne({ user: userId });
}

export async function getLabelProfile(userId) {
  return LabelProfile.findOne({ user: userId });
}

/**
 * Whether a user may see a submission's metadata at all.
 * - admin: everything
 * - owning artist: everything
 * - label: public + labels_only submissions in an active status; invite_only
 *   only once that label has already engaged with it
 * - anonymous: public submissions in an active status
 */
export async function canViewSubmission(user, submission) {
  if (!user) {
    return (
      submission.visibility === VISIBILITY.PUBLIC &&
      DISCOVERABLE_STATUSES.includes(submission.status)
    );
  }
  if (user.role === ROLES.ADMIN) return true;
  if (String(submission.artist) === String(user._id)) return true;
  if (user.role !== ROLES.LABEL) return false;

  if (submission.visibility === VISIBILITY.INVITE_ONLY) {
    const engaged = await Review.exists({ submission: submission._id, label: user._id });
    return Boolean(engaged);
  }
  return DISCOVERABLE_STATUSES.includes(submission.status);
}

/**
 * Listening is stricter than viewing: labels must be verified (when the
 * platform requires it) and the submission must be open for review.
 */
export async function canListenToSubmission(user, submission) {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (String(submission.artist) === String(user._id)) return true;
  if (user.role !== ROLES.LABEL) return false;
  if (!(await canViewSubmission(user, submission))) return false;
  if (!DISCOVERABLE_STATUSES.includes(submission.status)) return false;

  const settings = await getSettings();
  if (settings.requireLabelVerification) {
    const profile = await getLabelProfile(user._id);
    if (!profile?.verified) return false;
  }
  return true;
}

export async function assertCanViewSubmission(user, submission) {
  if (!(await canViewSubmission(user, submission))) {
    throw forbidden('You do not have access to this submission.');
  }
}

/**
 * A label may only review, shortlist, express interest in or propose on a
 * submission it is actually allowed to see. Visibility is checked here rather
 * than at each route so an invitation-only submission can never be engaged with
 * by simply knowing its id.
 */
export async function assertCanEngage(user, submission) {
  if (user?.role === ROLES.ADMIN) return;
  if (await canViewSubmission(user, submission)) return;
  if (submission.visibility === VISIBILITY.INVITE_ONLY) {
    throw forbidden('This submission is invitation-only.');
  }
  throw forbidden('This submission is not open to your label.');
}

export async function assertCanListen(user, submission) {
  if (!(await canListenToSubmission(user, submission))) {
    throw forbidden(
      'Audio is only available to the owning artist, the platform team, and verified labels.',
    );
  }
}

export default {
  canViewSubmission,
  canListenToSubmission,
  assertCanViewSubmission,
  assertCanEngage,
  assertCanListen,
  getArtistProfile,
  getLabelProfile,
};
