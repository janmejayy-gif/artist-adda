import { publicFile } from '../models/common.js';
import { COPYRIGHT_DECLARATION_TEXT } from '../models/Song.js';

const version = (file) => (file?.uploadedAt ? new Date(file.uploadedAt).getTime() : 0);

export const media = {
  avatar: (userId, file) =>
    file?.path ? `/api/media/avatar/${userId}?v=${version(file)}` : null,
  artistCover: (profileId, file) =>
    file?.path ? `/api/media/artist/${profileId}/cover?v=${version(file)}` : null,
  labelLogo: (profileId, file) =>
    file?.path ? `/api/media/label/${profileId}/logo?v=${version(file)}` : null,
  songCover: (songId, file) =>
    file?.path ? `/api/media/song/${songId}/cover?v=${version(file)}` : null,
  songAudio: (songId, kind) => `/api/media/song/${songId}/${kind}`,
  songLyrics: (songId) => `/api/media/song/${songId}/lyrics`,
  verificationDoc: (profileId) => `/api/media/label/${profileId}/verification`,
};

export function toUserDTO(user, { includeEmail = false } = {}) {
  if (!user) return null;
  const dto = {
    id: String(user._id ?? user.id),
    name: user.name,
    role: user.role,
    status: user.status,
    avatarUrl: media.avatar(user._id, user.avatar),
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
  if (includeEmail) dto.email = user.email;
  return dto;
}

export function toArtistDTO(profile, user) {
  if (!profile) return null;
  return {
    id: String(profile._id),
    userId: String(profile.user?._id ?? profile.user),
    stageName: profile.stageName,
    tagline: profile.tagline,
    bio: profile.bio,
    genres: profile.genres || [],
    languages: profile.languages || [],
    skills: profile.skills || [],
    socials: profile.socials || {},
    city: profile.city,
    country: profile.country,
    avatarUrl: media.avatar(profile.user?._id ?? profile.user, profile.avatar || user?.avatar),
    coverUrl: media.artistCover(profile._id, profile.cover),
    portfolio: (profile.portfolio || []).map((item) => ({
      id: String(item._id),
      title: item.title,
      url: item.url,
      type: item.type,
      description: item.description,
      addedAt: item.addedAt,
    })),
    isVerified: profile.isVerified,
    followers: profile.followers,
    createdAt: profile.createdAt,
    user: user ? { id: String(user._id), name: user.name } : null,
  };
}

export function toLabelDTO(profile, user, { includeContact = false } = {}) {
  if (!profile) return null;
  return {
    id: String(profile._id),
    userId: String(profile.user?._id ?? profile.user),
    labelName: profile.labelName,
    about: profile.about,
    website: profile.website,
    location: profile.location,
    foundedYear: profile.foundedYear,
    labelType: profile.labelType,
    genresOfInterest: profile.genresOfInterest || [],
    languagesOfInterest: profile.languagesOfInterest || [],
    logoUrl: media.labelLogo(profile._id, profile.logo),
    verified: profile.verified,
    verifiedAt: profile.verifiedAt,
    verificationNote: profile.verificationNote,
    contactEmail: includeContact ? profile.contactEmail : undefined,
    phone: includeContact ? profile.phone : undefined,
    hasVerificationDocument: Boolean(profile.verificationDocument?.path),
    createdAt: profile.createdAt,
    user: user ? { id: String(user._id), name: user.name, email: includeContact ? user.email : undefined } : null,
  };
}

function audioDTO(song, kind) {
  const file = song.audio?.[kind];
  if (!file?.path) return { available: false };
  return {
    available: true,
    url: media.songAudio(song._id, kind),
    originalName: file.originalName,
    mime: file.mime,
    size: file.size,
    uploadedAt: file.uploadedAt,
  };
}

export function toSongDTO(song, { includePrivate = true } = {}) {
  if (!song) return null;
  const dto = {
    id: String(song._id),
    artistId: String(song.artist?._id ?? song.artist),
    title: song.title,
    description: song.description,
    genre: song.genre,
    language: song.language,
    durationSec: song.durationSec,
    credits: song.credits || {},
    collaborators: (song.collaborators || []).map((c) => ({
      id: String(c._id),
      name: c.name,
      role: c.role,
      splitPercent: c.splitPercent,
    })),
    audio: {
      demo: audioDTO(song, 'demo'),
      final: audioDTO(song, 'final'),
    },
    coverUrl: media.songCover(song._id, song.cover),
    hasLyrics: Boolean(song.lyricsText || song.lyricsFile?.path),
    listenCount: song.listenCount,
    createdAt: song.createdAt,
    updatedAt: song.updatedAt,
  };

  if (includePrivate) {
    dto.lyricsText = song.lyricsText || '';
    dto.lyricsFileUrl = song.lyricsFile?.path ? media.songLyrics(song._id) : null;
    dto.copyright = {
      isOriginal: Boolean(song.copyright?.isOriginal),
      ownsRights: Boolean(song.copyright?.ownsRights),
      containsSamples: Boolean(song.copyright?.containsSamples),
      sampleDetails: song.copyright?.sampleDetails || '',
      declarationAcceptedAt: song.copyright?.declarationAcceptedAt || null,
      declarationVersion: song.copyright?.declarationVersion || null,
      declarationText: COPYRIGHT_DECLARATION_TEXT,
      complete: song.declarationComplete?.() ?? false,
    };
  } else {
    dto.hasDeclaration = song.declarationComplete?.() ?? false;
    dto.lyricsFile = publicFile(song.lyricsFile);
  }

  return dto;
}

export function toSubmissionDTO(submission, options = {}) {
  if (!submission) return null;
  const { song, artist, labelProfile, viewerReview, includePrivateSong = true } = options;
  return {
    id: String(submission._id),
    songId: String(submission.song?._id ?? submission.song),
    artistUserId: String(submission.artist?._id ?? submission.artist),
    title: submission.title,
    genre: submission.genre,
    language: submission.language,
    category: submission.category,
    visibility: submission.visibility,
    status: submission.status,
    pitch: submission.pitch,
    artistStageName: submission.artistStageName,
    stats: {
      views: submission.views || 0,
      listens: submission.listenCount || 0,
      interests: submission.interestCount || 0,
      shortlists: submission.shortlistCount || 0,
      rejections: submission.rejectionCount || 0,
    },
    statusHistory: (submission.statusHistory || []).map((event) => ({
      id: String(event._id),
      status: event.status,
      at: event.at,
      byRole: event.byRole,
      note: event.note,
    })),
    submittedAt: submission.submittedAt,
    lastActivityAt: submission.lastActivityAt,
    closedAt: submission.closedAt,
    closedReason: submission.closedReason,
    createdAt: submission.createdAt,
    updatedAt: submission.updatedAt,
    artist: artist || null,
    song: song ? toSongDTO(song, { includePrivate: includePrivateSong }) : null,
    myReview: viewerReview || null,
    label: labelProfile || null,
  };
}

export function toReviewDTO(review, { labelProfile } = {}) {
  if (!review) return null;
  return {
    id: String(review._id),
    submissionId: String(review.submission?._id ?? review.submission),
    labelUserId: String(review.label?._id ?? review.label),
    labelName: review.labelName,
    state: review.state,
    rating: review.rating,
    note: review.note,
    contactedAt: review.contactedAt,
    firstViewedAt: review.firstViewedAt,
    updatedAt: review.updatedAt,
    label: labelProfile || null,
  };
}

export function toProposalDTO(proposal, { songTitle } = {}) {
  if (!proposal) return null;
  return {
    id: String(proposal._id),
    submissionId: String(proposal.submission?._id ?? proposal.submission),
    artistUserId: String(proposal.artist?._id ?? proposal.artist),
    labelUserId: String(proposal.label?._id ?? proposal.label),
    labelName: proposal.labelName,
    songTitle: songTitle || proposal.songTitle || '',
    terms: proposal.terms,
    versions: (proposal.versions || []).map((v) => ({
      id: String(v._id),
      terms: v.terms,
      byRole: v.byRole,
      at: v.at,
      note: v.note,
    })),
    status: proposal.status,
    agreementId: proposal.agreement ? String(proposal.agreement) : null,
    respondedAt: proposal.respondedAt,
    acceptedAt: proposal.acceptedAt,
    createdAt: proposal.createdAt,
    updatedAt: proposal.updatedAt,
  };
}

export function toAgreementDTO(agreement) {
  if (!agreement) return null;
  return {
    id: String(agreement._id),
    submissionId: String(agreement.submission?._id ?? agreement.submission),
    proposalId: String(agreement.proposal?._id ?? agreement.proposal),
    songId: String(agreement.song?._id ?? agreement.song),
    artistUserId: String(agreement.artist?._id ?? agreement.artist),
    labelUserId: String(agreement.label?._id ?? agreement.label),
    songTitle: agreement.songTitle,
    labelName: agreement.labelName,
    dealType: agreement.dealType,
    terms: agreement.terms,
    ownership: agreement.ownership,
    status: agreement.status,
    consents: agreement.consents,
    audit: (agreement.audit || []).map((entry) => ({
      id: String(entry._id),
      action: entry.action,
      byRole: entry.byRole,
      at: entry.at,
      note: entry.note,
    })),
    effectiveAt: agreement.effectiveAt,
    expiresAt: agreement.expiresAt,
    createdAt: agreement.createdAt,
  };
}

export function toConversationDTO(conversation, { viewerId, participants = [] } = {}) {
  if (!conversation) return null;
  const others = participants.filter((p) => String(p._id) !== String(viewerId));
  const unread = conversation.unread?.get?.(String(viewerId)) ?? conversation.unread?.[viewerId] ?? 0;
  return {
    id: String(conversation._id),
    subject: conversation.subject,
    submissionId: conversation.submission ? String(conversation.submission) : null,
    proposalId: conversation.proposal ? String(conversation.proposal) : null,
    lastMessageAt: conversation.lastMessageAt,
    lastMessagePreview: conversation.lastMessagePreview,
    unread: Number(unread) || 0,
    participants: others.map((p) => ({
      id: String(p._id),
      name: p.name,
      role: p.role,
      avatarUrl: media.avatar(p._id, p.avatar),
    })),
    createdAt: conversation.createdAt,
  };
}

export function toMessageDTO(message, viewerId) {
  if (!message) return null;
  const sender = message.sender;
  const senderId = String(sender?._id ?? sender);
  return {
    id: String(message._id),
    conversationId: String(message.conversation?._id ?? message.conversation),
    sender: {
      id: senderId,
      name: sender?.name || 'Unknown',
      role: sender?.role || '',
      avatarUrl: sender?.avatar ? media.avatar(senderId, sender.avatar) : null,
    },
    body: message.body,
    kind: message.kind,
    mine: String(viewerId) === senderId,
    readByOthers: (message.readBy || []).some((id) => String(id) !== String(viewerId)),
    createdAt: message.createdAt,
  };
}

export function toReportDTO(report) {
  if (!report) return null;
  return {
    id: String(report._id),
    targetType: report.targetType,
    targetId: String(report.targetId),
    reason: report.reason,
    details: report.details,
    status: report.status,
    resolutionNote: report.resolutionNote,
    reporter: report.reporter
      ? {
          id: String(report.reporter._id ?? report.reporter),
          name: report.reporter.name,
          email: report.reporter.email,
          role: report.reporter.role,
        }
      : null,
    handledAt: report.handledAt,
    createdAt: report.createdAt,
  };
}

export default {
  media,
  toUserDTO,
  toArtistDTO,
  toLabelDTO,
  toSongDTO,
  toSubmissionDTO,
  toReviewDTO,
  toProposalDTO,
  toAgreementDTO,
  toConversationDTO,
  toMessageDTO,
  toReportDTO,
};
