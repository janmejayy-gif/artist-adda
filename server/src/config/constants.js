/**
 * Single source of truth for the platform's roles, vocabulary and the
 * submission status machine. Every route imports from here so the API and the
 * UI can never drift apart.
 */

export const ROLES = Object.freeze({
  ARTIST: 'artist',
  LABEL: 'label',
  ADMIN: 'admin',
});

export const ROLE_VALUES = Object.values(ROLES);

export const USER_STATUS = Object.freeze({
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  PENDING: 'pending',
});

export const SUBMISSION_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  SHORTLISTED: 'SHORTLISTED',
  REJECTED: 'REJECTED',
  LABEL_INTERESTED: 'LABEL_INTERESTED',
  NEGOTIATION: 'NEGOTIATION',
  CLOSED: 'CLOSED',
});

export const SUBMISSION_STATUS_VALUES = Object.values(SUBMISSION_STATUS);

/** Statuses visible in the public/label discovery feeds. */
export const DISCOVERABLE_STATUSES = [
  SUBMISSION_STATUS.SUBMITTED,
  SUBMISSION_STATUS.UNDER_REVIEW,
  SUBMISSION_STATUS.SHORTLISTED,
  SUBMISSION_STATUS.LABEL_INTERESTED,
  SUBMISSION_STATUS.NEGOTIATION,
];

/** Statuses a submission can still be acted upon by a label. */
export const OPEN_STATUSES = [
  SUBMISSION_STATUS.SUBMITTED,
  SUBMISSION_STATUS.UNDER_REVIEW,
  SUBMISSION_STATUS.SHORTLISTED,
  SUBMISSION_STATUS.LABEL_INTERESTED,
  SUBMISSION_STATUS.NEGOTIATION,
];

/**
 * Allowed forward transitions. Enforced server-side on every status change —
 * the UI only mirrors this map. An artist's withdrawal (-> CLOSED) and an
 * admin re-open are handled explicitly in the service layer.
 */
export const STATUS_TRANSITIONS = Object.freeze({
  DRAFT: [SUBMISSION_STATUS.SUBMITTED],
  SUBMITTED: [
    SUBMISSION_STATUS.UNDER_REVIEW,
    SUBMISSION_STATUS.SHORTLISTED,
    SUBMISSION_STATUS.REJECTED,
    SUBMISSION_STATUS.CLOSED,
  ],
  UNDER_REVIEW: [
    SUBMISSION_STATUS.SHORTLISTED,
    SUBMISSION_STATUS.REJECTED,
    SUBMISSION_STATUS.LABEL_INTERESTED,
    SUBMISSION_STATUS.CLOSED,
  ],
  SHORTLISTED: [
    SUBMISSION_STATUS.LABEL_INTERESTED,
    SUBMISSION_STATUS.REJECTED,
    SUBMISSION_STATUS.CLOSED,
  ],
  REJECTED: [SUBMISSION_STATUS.UNDER_REVIEW, SUBMISSION_STATUS.CLOSED],
  LABEL_INTERESTED: [
    SUBMISSION_STATUS.NEGOTIATION,
    SUBMISSION_STATUS.SHORTLISTED,
    SUBMISSION_STATUS.CLOSED,
  ],
  NEGOTIATION: [SUBMISSION_STATUS.CLOSED, SUBMISSION_STATUS.LABEL_INTERESTED],
  CLOSED: [],
});

export function canTransition(from, to) {
  if (from === to) return true;
  return (STATUS_TRANSITIONS[from] || []).includes(to);
}

export const REVIEW_STATE = Object.freeze({
  VIEWED: 'viewed',
  SHORTLISTED: 'shortlisted',
  REJECTED: 'rejected',
  INTERESTED: 'interested',
});

export const REVIEW_STATE_VALUES = Object.values(REVIEW_STATE);

export const PROPOSAL_STATUS = Object.freeze({
  PROPOSED: 'proposed',
  COUNTERED: 'countered',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  WITHDRAWN: 'withdrawn',
});

export const PROPOSAL_STATUS_VALUES = Object.values(PROPOSAL_STATUS);

export const DEAL_TYPES = Object.freeze({
  LICENSE: 'license',
  DISTRIBUTION: 'distribution',
  COLLABORATION: 'collaboration',
  PUBLISHING: 'publishing',
});

export const DEAL_TYPE_VALUES = Object.values(DEAL_TYPES);

export const AGREEMENT_STATUS = Object.freeze({
  PENDING_ARTIST_CONSENT: 'pending_artist_consent',
  ACTIVE: 'active',
  DECLINED: 'declined',
  TERMINATED: 'terminated',
});

export const AGREEMENT_STATUS_VALUES = Object.values(AGREEMENT_STATUS);

export const GENRES = [
  'Pop',
  'Indie',
  'Hip-Hop',
  'R&B',
  'Rock',
  'Electronic',
  'Folk',
  'Classical',
  'Bollywood',
  'Punjabi',
  'Sufi',
  'Devotional',
  'Jazz',
  'Lo-fi',
  'Metal',
  'World',
];

export const LANGUAGES = [
  'Hindi',
  'English',
  'Punjabi',
  'Marathi',
  'Tamil',
  'Telugu',
  'Bengali',
  'Kannada',
  'Malayalam',
  'Gujarati',
  'Urdu',
  'Bhojpuri',
  'Other',
];

export const SUBMISSION_CATEGORIES = [
  'Single',
  'EP',
  'Album',
  'Film / Series',
  'Commercial / Jingle',
  'Collaboration',
  'Remix',
];

export const VISIBILITY = Object.freeze({
  PUBLIC: 'public',
  LABELS_ONLY: 'labels_only',
  INVITE_ONLY: 'invite_only',
});

export const VISIBILITY_VALUES = Object.values(VISIBILITY);

export const REPORT_STATUS = Object.freeze({
  OPEN: 'open',
  REVIEWING: 'reviewing',
  RESOLVED: 'resolved',
  DISMISSED: 'dismissed',
});

export const REPORT_STATUS_VALUES = Object.values(REPORT_STATUS);

export const REPORT_REASON_VALUES = [
  'copyright',
  'impersonation',
  'harassment',
  'spam',
  'explicit_content',
  'fraud',
  'other',
];

export const NOTIFICATION_TYPE = Object.freeze({
  SUBMISSION_UPDATE: 'submission_update',
  INTEREST: 'interest',
  MESSAGE: 'message',
  PROPOSAL: 'proposal',
  AGREEMENT: 'agreement',
  VERIFICATION: 'verification',
  SYSTEM: 'system',
});
