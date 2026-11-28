import { vi } from 'vitest';

const iso = new Date('2025-10-04T09:30:00.000Z').toISOString();

export const artistPublic = {
  id: 'artist-1',
  userId: 'user-artist',
  stageName: 'Meera Rao',
  tagline: 'Hindi indie folk from Pune.',
  bio: 'Meera writes in Hindi and English and records with a four-piece in Pune.',
  genres: ['Indie', 'Folk'],
  languages: ['Hindi', 'English'],
  skills: ['Vocals', 'Songwriting'],
  socials: { instagram: 'https://instagram.com/example', website: 'https://example.com' },
  city: 'Pune',
  country: 'India',
  avatarUrl: null,
  coverUrl: null,
  portfolio: [],
  isVerified: false,
  followers: 0,
  createdAt: iso,
  user: { id: 'user-artist', name: 'Meera Rao' },
  traction: 2,
};

export const labelPublic = {
  id: 'label-1',
  userId: 'user-label',
  labelName: 'Third Floor Records',
  about: 'Independent label focused on Indian indie-folk.',
  website: 'https://example.com/label',
  location: 'Bengaluru',
  foundedYear: 2018,
  labelType: 'independent',
  genresOfInterest: ['Indie', 'Folk'],
  languagesOfInterest: ['Hindi'],
  logoUrl: null,
  verified: true,
  verifiedAt: iso,
  createdAt: iso,
  user: { id: 'user-label', name: 'Kabir Sen' },
};

export const song = {
  id: 'song-1',
  artistId: 'user-artist',
  title: 'Monsoon Letters',
  description: 'A slow-burning letter to a city that keeps rearranging itself.',
  genre: 'Indie',
  language: 'Hindi',
  durationSec: 214,
  credits: { composer: 'Meera Rao', lyricist: 'Meera Rao', producer: 'Aditya Kulkarni' },
  collaborators: [{ id: 'c1', name: 'Aditya Kulkarni', role: 'producer', splitPercent: 20 }],
  audio: {
    demo: { available: true, url: '/api/media/song/song-1/demo', mime: 'audio/wav', size: 1024, uploadedAt: iso, originalName: 'demo.wav' },
    final: { available: false },
  },
  coverUrl: null,
  hasLyrics: true,
  lyricsText: 'Baarish ki chitthi, sheher ke naam',
  lyricsFileUrl: null,
  copyright: {
    isOriginal: true,
    ownsRights: true,
    containsSamples: false,
    sampleDetails: '',
    declarationAcceptedAt: iso,
    declarationVersion: '1.0',
    declarationText: 'I declare that this recording is my original work…',
    complete: true,
  },
  listenCount: 4,
  createdAt: iso,
  updatedAt: iso,
};

export const submissionSummary = {
  id: 'sub-1',
  songId: 'song-1',
  artistUserId: 'user-artist',
  title: 'Monsoon Letters',
  genre: 'Indie',
  language: 'Hindi',
  category: 'Single',
  visibility: 'public',
  status: 'LABEL_INTERESTED',
  pitch: 'Looking for a sync-friendly indie-folk licence.',
  artistStageName: 'Meera Rao',
  stats: { views: 3, listens: 4, interests: 1, shortlists: 1, rejections: 0 },
  statusHistory: [
    { id: 'h1', status: 'SUBMITTED', at: iso, byRole: 'artist', note: 'Submitted to the marketplace' },
    { id: 'h2', status: 'UNDER_REVIEW', at: iso, byRole: 'label', note: 'Third Floor Records opened the submission' },
  ],
  submittedAt: iso,
  lastActivityAt: iso,
  closedAt: null,
  createdAt: iso,
  updatedAt: iso,
  artist: artistPublic,
  song,
  myReview: null,
  signals: { labelsInterested: 1, shortlists: 1 },
  coverUrl: null,
  hasDemo: true,
  hasFinal: false,
};

export const submissionDetail = {
  submission: submissionSummary,
  reviews: [{ id: 'r1', labelName: 'Third Floor Records', state: 'shortlisted', note: '' }],
  permissions: { isOwner: false, isAdmin: false, canListen: true, canReview: true, canWithdraw: false },
  labelProfile: { ...labelPublic, contactEmail: 'ar@example.com', phone: '' },
};

export const proposal = {
  id: 'prop-1',
  submissionId: 'sub-1',
  labelUserId: 'user-label',
  artistUserId: 'user-artist',
  labelName: 'Third Floor Records',
  songTitle: 'Monsoon Letters',
  terms: {
    dealType: 'license',
    royaltyPercent: 22,
    advanceAmount: 50000,
    currency: 'INR',
    territory: 'India',
    termMonths: 24,
    exclusivity: false,
    notes: 'Non-exclusive sync + streaming licence.',
  },
  versions: [
    {
      id: 'v1',
      terms: {
        dealType: 'license',
        royaltyPercent: 22,
        advanceAmount: 50000,
        currency: 'INR',
        territory: 'India',
        termMonths: 24,
        exclusivity: false,
        notes: '',
      },
      byRole: 'label',
      at: iso,
      note: '',
    },
  ],
  status: 'proposed',
  agreementId: null,
  respondedAt: null,
  acceptedAt: null,
  createdAt: iso,
  updatedAt: iso,
};

export const agreement = {
  id: 'agr-1',
  submissionId: 'sub-1',
  proposalId: 'prop-1',
  songId: 'song-1',
  artistUserId: 'user-artist',
  labelUserId: 'user-label',
  songTitle: 'Monsoon Letters',
  labelName: 'Third Floor Records',
  dealType: 'license',
  terms: {
    dealType: 'license',
    royaltyPercent: 22,
    advanceAmount: 50000,
    currency: 'INR',
    territory: 'India',
    termMonths: 24,
    exclusivity: false,
    notes: '',
  },
  ownership: {
    retainedByArtist: true,
    copyrightTransfer: false,
    statement: 'Copyright remains with the artist.',
  },
  status: 'pending_artist_consent',
  consents: {
    label: { name: 'Third Floor Records', at: iso, statement: 'Label agrees.' },
    artist: { name: '', at: null, statement: '' },
  },
  audit: [{ id: 'a1', action: 'agreement.created', byRole: 'artist', at: iso, note: 'Artist accepted terms.' }],
  effectiveAt: null,
  expiresAt: null,
  createdAt: iso,
};

export const conversationSummary = {
  id: 'conv-1',
  subject: 'Third Floor Records · "Monsoon Letters"',
  submissionId: 'sub-1',
  proposalId: null,
  lastMessageAt: iso,
  lastMessagePreview: 'We would love to license this.',
  unread: 1,
  participants: [{ id: 'user-label', name: 'Kabir Sen', role: 'label', avatarUrl: null }],
  createdAt: iso,
};

export const sessionFor = (role = 'artist') => ({
  token: 'test-token',
  user: {
    id: role === 'label' ? 'user-label' : role === 'admin' ? 'user-admin' : 'user-artist',
    name: role === 'label' ? 'Kabir Sen' : role === 'admin' ? 'Platform Admin' : 'Meera Rao',
    email: `${role}@preview.local`,
    role,
    status: 'active',
    avatarUrl: null,
    createdAt: iso,
  },
  artist: role === 'artist' ? artistPublic : null,
  label: role === 'label' ? { ...labelPublic, contactEmail: 'ar@example.com' } : null,
  unreadNotifications: 1,
});

const pagination = (total = 1) => ({ page: 1, limit: 12, total, pages: 1, hasMore: false });

const ROUTES = {
  '/discover/stats': {
    artists: 1,
    labels: 1,
    verifiedLabels: 1,
    songs: 1,
    openSubmissions: 1,
    topGenres: [{ genre: 'Indie', count: 1 }],
  },
  '/discover/meta': {
    genres: ['Indie', 'Folk', 'Pop'],
    languages: ['Hindi', 'English'],
    categories: ['Single', 'EP'],
    statuses: ['SUBMITTED', 'UNDER_REVIEW'],
    platform: {
      name: 'Artist Adda',
      tagline: 'Where independent music meets the people who sign it.',
      announcement: '',
      supportEmail: 'hello@artistadda.test',
      allowRegistrations: true,
      allowPublicDiscovery: true,
      requireLabelVerification: true,
      maxSubmissionsPerArtist: 0,
    },
  },
  '/discover/songs': { items: [submissionSummary], pagination: pagination() },
  '/discover/labels': { items: [labelPublic] },
  '/discover/artists': { items: [artistPublic] },
  '/discover/featured-artists': {
    items: [
      { id: 'feat-1', name: 'Madhur Sharma', role: 'Singer-Songwriter', note: '', isPlaceholder: false, profileId: null, genres: [], city: '', avatarUrl: null },
      { id: 'feat-2', name: 'Janmejay Tiwari', role: 'Producer & Director', note: '', isPlaceholder: false, profileId: null, genres: [], city: '', avatarUrl: null },
      { id: 'feat-3', name: 'Next Big Sound', role: 'Multi-Genre Creator', note: 'Open slot reserved for the next curated artist.', isPlaceholder: true, profileId: null, genres: [], city: '', avatarUrl: null },
    ],
  },
  '/artists/me': { profile: artistPublic, completeness: 75 },
  '/artists/artist-1': { profile: artistPublic, submissions: [submissionSummary], stats: { songs: 1, genres: 2 } },
  '/artists': { items: [artistPublic], pagination: pagination() },
  '/labels/me/reviews': {
    items: [{ review: { id: 'r1', state: 'shortlisted', rating: 4, note: 'Strong vocal.', updatedAt: iso }, submission: submissionSummary }],
    pagination: pagination(),
    counts: { shortlisted: 1 },
  },
  '/labels/me': {
    profile: { ...labelPublic, contactEmail: 'ar@example.com', hasVerificationDocument: true, verificationNote: 'Verified.' },
    verificationRequired: true,
    canListen: true,
    stats: { availableSubmissions: 1, shortlisted: 1, interested: 1, activeProposals: 1 },
  },
  '/labels/label-1': { profile: labelPublic, activities: { genresOfInterest: ['Indie'], languagesOfInterest: ['Hindi'], artistsInGenres: 1 } },
  '/labels': { items: [labelPublic], pagination: pagination() },
  '/auth/me': sessionFor('artist'),
  '/submissions/mine': { items: [submissionSummary], pagination: pagination() },
  '/submissions/sub-1': submissionDetail,
  '/submissions': { items: [submissionSummary], pagination: pagination(), meta: { canListen: true, role: 'label' } },
  '/songs/mine': { items: [{ ...song, submission: { id: 'sub-1', status: 'LABEL_INTERESTED', submittedAt: iso } }] },
  '/songs/song-1': { song, submission: null },
  '/analytics/artist': {
    totals: { submissions: 1, labelViews: 3, listens: 4, interests: 1, shortlists: 1 },
    statusCounts: { LABEL_INTERESTED: 1, CLOSED: 0 },
    monthlySubmissions: [{ month: '2025-10', count: 1 }],
    submissions: [],
  },
  '/analytics/label': {
    totals: { reviewed: 2, shortlisted: 1, interested: 1, rejected: 0, proposals: 1, activeProposals: 1, agreements: 0, avgRating: 4 },
    monthlyActivity: [{ month: '2025-10', count: 2 }],
    genreInterest: [{ genre: 'Indie', count: 2 }],
    recentReviews: [{ id: 'r1', submissionId: 'sub-1', title: 'Monsoon Letters', state: 'shortlisted', rating: 4, updatedAt: iso }],
  },
  '/conversations/conv-1': {
    conversation: { ...conversationSummary, subject: 'Third Floor Records · "Monsoon Letters"' },
    messages: [
      {
        id: 'm1',
        conversationId: 'conv-1',
        sender: { id: 'user-label', name: 'Kabir Sen', role: 'label', avatarUrl: null },
        body: 'We would love to license this.',
        kind: 'text',
        mine: false,
        createdAt: iso,
      },
    ],
    submission: { id: 'sub-1', title: 'Monsoon Letters', status: 'LABEL_INTERESTED', artistId: 'user-artist' },
    subject: 'Third Floor Records · "Monsoon Letters"',
  },
  '/conversations': { items: [conversationSummary], unread: 1 },
  '/notifications/unread-count': { unread: 1 },
  '/notifications': {
    items: [
      {
        id: 'n1',
        type: 'interest',
        title: 'Third Floor Records is interested in "Monsoon Letters"',
        body: 'Open the conversation to discuss next steps.',
        link: '/messages/conv-1',
        read: false,
        createdAt: iso,
      },
    ],
    pagination: { ...pagination(), limit: 25 },
    unread: 1,
  },
  '/proposals/prop-1': {
    proposal,
    submission: { id: 'sub-1', title: 'Monsoon Letters' },
    artist: { stageName: 'Meera Rao' },
    agreementId: null,
    permissions: { canCounter: true, canAccept: false, canDecline: true, canWithdraw: true, isAdmin: false },
  },
  '/proposals': { items: [proposal] },
  '/agreements/agr-1': {
    agreement,
    permissions: { canSign: false, canTerminate: false, isParty: true },
    signatureText: 'I have read the terms and consent to this licence.',
  },
  '/agreements': { items: [agreement] },
  '/admin/stats': {
    totals: { artists: 3, labels: 2, admins: 1, suspended: 0, songs: 4, submissions: 3, agreements: 1, openReports: 1, pendingLabelVerifications: 1, reviews: 5, proposals: 2 },
    statusBreakdown: { SUBMITTED: 1, UNDER_REVIEW: 1, CLOSED: 1 },
    monthlySubmissions: [{ month: '2025-10', count: 3 }],
    genreBreakdown: [{ genre: 'Indie', count: 2 }],
    topLabels: [{ labelId: 'label-1', name: 'Third Floor Records', reviews: 3, shortlists: 1, interests: 1 }],
    recentAudit: [{ id: 'a1', action: 'admin.label.verified', actorRole: 'admin', actorEmail: 'admin@preview.local', entityType: 'LabelProfile', createdAt: iso }],
  },
  '/admin/users': {
    items: [
      {
        id: 'user-artist',
        name: 'Meera Rao',
        email: 'meera@preview.local',
        role: 'artist',
        status: 'active',
        createdAt: iso,
        profile: { kind: 'artist', name: 'Meera Rao' },
      },
    ],
    pagination: { ...pagination(), limit: 20 },
  },
  '/admin/labels': {
    items: [{ ...labelPublic, verified: false, hasVerificationDocument: true, verificationNote: '' }],
    pagination: { ...pagination(), limit: 20 },
  },
  '/admin/submissions': {
    items: [
      {
        id: 'sub-1',
        title: 'Monsoon Letters',
        genre: 'Indie',
        language: 'Hindi',
        category: 'Single',
        status: 'LABEL_INTERESTED',
        visibility: 'public',
        artistStageName: 'Meera Rao',
        artistUserId: 'user-artist',
        submittedAt: iso,
        isModerated: false,
        stats: { views: 3, interests: 1, shortlists: 1 },
        hasAudio: true,
      },
    ],
    pagination: { ...pagination(), limit: 20 },
  },
  '/admin/reports': {
    items: [
      {
        id: 'rep-1',
        targetType: 'submission',
        targetId: 'sub-1',
        reason: 'copyright',
        details: 'This melody matches an unreleased track.',
        status: 'open',
        resolutionNote: '',
        createdAt: iso,
        reporter: { name: 'Meera Rao', email: 'meera@preview.local', role: 'artist' },
      },
    ],
    pagination: { ...pagination(), limit: 20 },
  },
  '/admin/settings': {
    settings: {
      platformName: 'Artist Adda',
      tagline: 'Where independent music meets the people who sign it.',
      allowRegistrations: true,
      requireLabelVerification: true,
      allowPublicDiscovery: true,
      maxSubmissionsPerArtist: 0,
      supportEmail: 'hello@artistadda.test',
      announcement: 'Submissions close on 24 December.',
    },
  },
  '/admin/audit-logs': {
    items: [
      {
        id: 'a1',
        action: 'admin.label.verified',
        actorRole: 'admin',
        actorEmail: 'admin@preview.local',
        entityType: 'LabelProfile',
        entityId: 'label-1',
        meta: { note: 'Checked.' },
        createdAt: iso,
      },
    ],
    pagination: { ...pagination(), limit: 40 },
  },
  '/reports/mine': { items: [], pagination: pagination(0) },
};

/**
 * A fixture value that describes a failing response instead of a payload, so a
 * page's error state can be exercised: `apiFailure(403, { error: {...} })`.
 */
export class MockApiFailure {
  constructor(status, payload) {
    this.status = status;
    this.payload = payload;
  }
}

export const apiFailure = (status, payload) => new MockApiFailure(status, payload);

/**
 * Replace global fetch with a deterministic fixture responder.
 * Longest matching path prefix wins, so /submissions/mine beats /submissions.
 */
export function mockApi(overrides = {}) {
  const routes = { ...ROUTES, ...overrides };
  const keys = Object.keys(routes).sort((a, b) => b.length - a.length);

  global.fetch = vi.fn(async (input, options = {}) => {
    const raw = typeof input === 'string' ? input : input.url;
    const url = new URL(raw, 'http://localhost');
    const path = url.pathname.replace(/^\/api/, '') || '/';
    const method = (options.method || 'GET').toUpperCase();

    const match = keys.find((key) => path === key || path.startsWith(`${key}/`) || path.startsWith(key));

    let payload;
    if (match) {
      payload = typeof routes[match] === 'function' ? routes[match]({ path, method, url }) : routes[match];
    } else if (method !== 'GET') {
      payload = { ok: true };
    } else {
      payload = { items: [], pagination: pagination(0) };
    }

    if (payload instanceof MockApiFailure) {
      const body = JSON.stringify(
        payload.payload ?? { error: { message: 'Something went wrong.', code: 'ERROR' } },
      );
      return {
        ok: false,
        status: payload.status,
        headers: { get: () => 'application/json' },
        text: async () => body,
        json: async () => JSON.parse(body),
        blob: async () => new Blob([body], { type: 'application/json' }),
      };
    }

    if (payload instanceof Blob) {
      return { ok: true, status: 200, blob: async () => payload, text: async () => '' };
    }

    const text = JSON.stringify(payload);
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => text,
      json: async () => payload,
      blob: async () => new Blob([text], { type: 'application/json' }),
    };
  });

  return global.fetch;
}

export { pagination, ROUTES };
