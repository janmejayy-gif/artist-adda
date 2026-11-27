export const STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SUBMITTED: { label: 'Submitted', tone: 'info' },
  UNDER_REVIEW: { label: 'Under review', tone: 'accent' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'success' },
  REJECTED: { label: 'Passed', tone: 'danger' },
  LABEL_INTERESTED: { label: 'Label interested', tone: 'accent' },
  NEGOTIATION: { label: 'In negotiation', tone: 'warning' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

export const statusMeta = (status) => STATUS_META[status] || { label: status || 'Unknown', tone: 'neutral' };

export const PROPOSAL_META = {
  proposed: { label: 'Proposed', tone: 'info' },
  countered: { label: 'Countered', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
};

export const AGREEMENT_META = {
  pending_artist_consent: { label: 'Awaiting signature', tone: 'warning' },
  active: { label: 'Active', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  terminated: { label: 'Terminated', tone: 'neutral' },
};

export const DEAL_LABELS = {
  license: 'Licence',
  distribution: 'Distribution',
  collaboration: 'Collaboration',
  publishing: 'Publishing',
};

export const REVIEW_LABELS = {
  viewed: 'Viewed',
  shortlisted: 'Shortlisted',
  rejected: 'Passed',
  interested: 'Interested',
};

export function formatDate(value, { withTime = false, short = false } = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const options = short
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  if (withTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return date.toLocaleDateString('en-IN', options);
}

export function timeAgo(value) {
  if (!value) return '';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.round(months / 12)}y ago`;
}

export function formatClock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDuration(seconds) {
  if (!seconds) return null;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '·';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function formatMoney(amount, currency = 'INR') {
  if (amount === null || amount === undefined) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function dashboardPath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'label') return '/label';
  return '/artist';
}

export const monthLabel = (value) => {
  const [year, month] = String(value).split('-');
  if (!month) return value;
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'short' });
};
