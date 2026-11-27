import { Router } from 'express';
import { z } from 'zod';
import Proposal from '../models/Proposal.js';
import Submission from '../models/Submission.js';
import Agreement from '../models/Agreement.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import ArtistProfile from '../models/ArtistProfile.js';
import {
  DEAL_TYPE_VALUES,
  NOTIFICATION_TYPE,
  PROPOSAL_STATUS,
  ROLES,
  SUBMISSION_STATUS,
  canTransition,
} from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { objectId, parseSchema } from '../utils/validation.js';
import { toProposalDTO } from '../services/serializers.js';
import { getLabelProfile } from '../services/access.js';
import { transitionStatus } from '../services/workflow.js';
import { createNotification } from '../services/notifications.js';
import { recordAudit } from '../services/audit.js';

const router = Router();

const termsSchema = z.object({
  dealType: z.enum(DEAL_TYPE_VALUES),
  royaltyPercent: z.coerce.number().min(0).max(100).default(0),
  advanceAmount: z.coerce.number().min(0).default(0),
  currency: z.string().trim().min(1).max(8).default('INR'),
  territory: z.string().trim().min(1).max(200).default('Worldwide'),
  termMonths: z.coerce.number().int().min(0).max(600).default(12),
  exclusivity: z.boolean().default(false),
  notes: z.string().trim().max(2000).optional().default(''),
});

async function loadParticipantProposal(id, user) {
  const proposal = await Proposal.findById(id).populate('submission', 'title status artist label');
  if (!proposal) throw notFound('Proposal not found.');
  const isArtist = String(proposal.artist) === String(user._id);
  const isLabel = String(proposal.label) === String(user._id);
  if (!isArtist && !isLabel && user.role !== ROLES.ADMIN) {
    throw forbidden('You are not part of this negotiation.');
  }
  return { proposal, isArtist, isLabel, isAdmin: user.role === ROLES.ADMIN };
}

async function openConversationFor(proposal) {
  let conversation = await Conversation.findOne({
    participants: { $all: [proposal.artist, proposal.label], $size: 2 },
    submission: proposal.submission?._id ?? proposal.submission,
  });
  if (!conversation) {
    conversation = await Conversation.create({
      participants: [proposal.label, proposal.artist],
      subject: `Deal · "${proposal.songTitle || 'Submission'}"`,
      submission: proposal.submission?._id ?? proposal.submission,
      proposal: proposal._id,
      lastMessageAt: new Date(),
    });
  }
  return conversation;
}

/** Label sends a first proposal. */
router.post(
  '/',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z
        .object({
          submissionId: objectId,
          note: z.string().trim().max(1000).optional(),
        })
        .and(termsSchema),
      req.body,
    );

    const labelProfile = await getLabelProfile(req.user._id);
    if (!labelProfile?.verified) {
      throw forbidden('Only verified labels can send proposals.');
    }

    const submission = await Submission.findById(data.submissionId);
    if (!submission) throw notFound('Submission not found.');
    if (!submission.isOpen) throw conflict('This submission is no longer open.');

    const existingActive = await Agreement.exists({
      submission: submission._id,
      status: { $in: ['active', 'pending_artist_consent'] },
    });
    if (existingActive) throw conflict('An agreement already exists for this submission.');

    // Reach NEGOTIATION through a legal path in the state machine.
    if (!canTransition(submission.status, SUBMISSION_STATUS.NEGOTIATION)) {
      if (submission.status === SUBMISSION_STATUS.SUBMITTED) {
        await transitionStatus(submission, SUBMISSION_STATUS.UNDER_REVIEW, req.user, {
          note: 'Proposal opened by label',
          req,
        });
      } else if (submission.status !== SUBMISSION_STATUS.NEGOTIATION) {
        await transitionStatus(submission, SUBMISSION_STATUS.LABEL_INTERESTED, req.user, {
          note: 'Proposal opened by label',
          req,
        });
      }
    }

    const terms = {
      dealType: data.dealType,
      royaltyPercent: data.royaltyPercent,
      advanceAmount: data.advanceAmount,
      currency: data.currency,
      territory: data.territory,
      termMonths: data.termMonths,
      exclusivity: data.exclusivity,
      notes: data.notes || '',
    };

    const proposal = await Proposal.create({
      submission: submission._id,
      song: submission.song,
      artist: submission.artist,
      label: req.user._id,
      labelName: labelProfile.labelName,
      songTitle: submission.title,
      createdBy: req.user._id,
      terms,
      versions: [{ terms, by: req.user._id, byRole: req.user.role, note: data.note || '' }],
      status: PROPOSAL_STATUS.PROPOSED,
    });

    await transitionStatus(submission, SUBMISSION_STATUS.NEGOTIATION, req.user, {
      note: `${labelProfile.labelName} sent a ${data.dealType} proposal`,
      req,
    });

    const conversation = await openConversationFor(proposal);
    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      kind: 'proposal',
      body: `Proposal: ${data.dealType} · ${data.royaltyPercent}% royalty · ${
        data.termMonths
      } months · ${data.territory}.${data.notes ? `\n\n${data.notes}` : ''}`,
    });
    conversation.lastMessageAt = message.createdAt;
    conversation.lastMessagePreview = message.body.slice(0, 200);
    conversation.unread.set(String(submission.artist), (conversation.unread.get(String(submission.artist)) || 0) + 1);
    await conversation.save();

    await createNotification({
      userId: submission.artist,
      type: NOTIFICATION_TYPE.PROPOSAL,
      title: `${labelProfile.labelName} sent a proposal for "${submission.title}"`,
      body: `Deal type: ${data.dealType}. Review the terms and respond in Artist Adda.`,
      link: `/proposals/${proposal._id}`,
      email: true,
    });

    await recordAudit(req, {
      action: 'proposal.created',
      entityType: 'Proposal',
      entityId: proposal._id,
      meta: { terms },
    });

    res.status(201).json({
      proposal: toProposalDTO(proposal),
      conversationId: String(conversation._id),
    });
  }),
);

/** Role-aware list. */
router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const filter =
      req.user.role === ROLES.ARTIST
        ? { artist: req.user._id }
        : req.user.role === ROLES.LABEL
          ? { label: req.user._id }
          : {};

    const proposals = await Proposal.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('submission', 'title genre language');

    res.json({
      items: proposals.map((proposal) =>
        toProposalDTO(proposal, { songTitle: proposal.submission?.title || proposal.songTitle }),
      ),
    });
  }),
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { proposal, isArtist, isLabel, isAdmin } = await loadParticipantProposal(id, req.user);

    const [artistProfile, agreement] = await Promise.all([
      ArtistProfile.findOne({ user: proposal.artist }).lean(),
      proposal.agreement ? Agreement.findById(proposal.agreement) : null,
    ]);

    res.json({
      proposal: toProposalDTO(proposal, { songTitle: proposal.submission?.title }),
      submission: proposal.submission
        ? {
            id: String(proposal.submission._id),
            title: proposal.submission.title,
          }
        : null,
      artist: artistProfile ? { stageName: artistProfile.stageName } : null,
      agreementId: agreement ? String(agreement._id) : null,
      permissions: {
        canCounter: (isArtist || isLabel) && [PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status),
        canAccept: isArtist && [PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status),
        canDecline: (isArtist || isLabel) && [PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status),
        canWithdraw: isLabel && [PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status),
        isAdmin,
      },
    });
  }),
);

/** Counter-offer: record a new terms version and hand the ball back. */
router.post(
  '/:id/counter',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { proposal, isArtist, isLabel } = await loadParticipantProposal(id, req.user);
    if (!isArtist && !isLabel) throw forbidden('Only the two parties can counter a proposal.');
    if (![PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status)) {
      throw conflict('This proposal is no longer open for negotiation.');
    }

    const data = parseSchema(
      z.object({
        dealType: z.enum(DEAL_TYPE_VALUES).optional(),
        royaltyPercent: z.coerce.number().min(0).max(100).optional(),
        advanceAmount: z.coerce.number().min(0).optional(),
        currency: z.string().trim().min(1).max(8).optional(),
        territory: z.string().trim().min(1).max(200).optional(),
        termMonths: z.coerce.number().int().min(0).max(600).optional(),
        exclusivity: z.boolean().optional(),
        notes: z.string().trim().max(2000).optional(),
        note: z.string().trim().max(1000).optional(),
      }),
      req.body,
    );

    const merged = {
      dealType: data.dealType ?? proposal.terms.dealType,
      royaltyPercent: data.royaltyPercent ?? proposal.terms.royaltyPercent,
      advanceAmount: data.advanceAmount ?? proposal.terms.advanceAmount,
      currency: data.currency ?? proposal.terms.currency,
      territory: data.territory ?? proposal.terms.territory,
      termMonths: data.termMonths ?? proposal.terms.termMonths,
      exclusivity: data.exclusivity ?? proposal.terms.exclusivity,
      notes: data.notes ?? proposal.terms.notes,
    };

    proposal.terms = merged;
    proposal.versions.push({
      terms: merged,
      by: req.user._id,
      byRole: req.user.role,
      note: data.note || '',
    });
    proposal.status = PROPOSAL_STATUS.COUNTERED;
    await proposal.save();

    const counterparty = isArtist ? proposal.label : proposal.artist;
    await createNotification({
      userId: counterparty,
      type: NOTIFICATION_TYPE.PROPOSAL,
      title: `Counter-offer on "${proposal.songTitle}"`,
      body: `${req.user.name} proposed revised terms: ${merged.royaltyPercent}% royalty, ${merged.termMonths} months.`,
      link: `/proposals/${proposal._id}`,
      email: true,
    });

    await recordAudit(req, {
      action: 'proposal.countered',
      entityType: 'Proposal',
      entityId: proposal._id,
      meta: { terms: merged },
    });

    res.json({ proposal: toProposalDTO(proposal) });
  }),
);

/** Artist accepts the terms; an agreement record is created awaiting signature. */
router.post(
  '/:id/accept',
  authenticate,
  requireRole(ROLES.ARTIST),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { proposal, isArtist } = await loadParticipantProposal(id, req.user);
    if (!isArtist) throw forbidden('Only the artist can accept a proposal.');
    if (![PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status)) {
      throw conflict('This proposal cannot be accepted in its current state.');
    }

    const submission = await Submission.findById(proposal.submission?._id ?? proposal.submission);
    if (!submission) throw notFound('Submission not found.');

    const duplicate = await Agreement.exists({
      submission: submission._id,
      status: { $in: ['active', 'pending_artist_consent'] },
    });
    if (duplicate) throw conflict('An agreement already exists for this submission.');

    const expiresAt =
      proposal.terms.termMonths > 0
        ? new Date(Date.now() + proposal.terms.termMonths * 30 * 24 * 60 * 60 * 1000)
        : null;

    const agreement = await Agreement.create({
      submission: submission._id,
      proposal: proposal._id,
      song: submission.song,
      artist: proposal.artist,
      label: proposal.label,
      songTitle: submission.title,
      labelName: proposal.labelName,
      dealType: proposal.terms.dealType,
      terms: proposal.terms,
      status: 'pending_artist_consent',
      consents: {
        label: {
          user: proposal.label,
          name: proposal.labelName,
          at: new Date(),
          statement: 'Label submitted these terms and agrees to be bound by them.',
        },
        artist: { user: null, name: '', at: null, statement: '' },
      },
      audit: [
        {
          action: 'agreement.created',
          by: req.user._id,
          byRole: req.user.role,
          note: 'Artist accepted the proposal terms.',
          snapshot: proposal.terms,
        },
      ],
    });

    proposal.status = PROPOSAL_STATUS.ACCEPTED;
    proposal.acceptedAt = new Date();
    proposal.respondedAt = new Date();
    proposal.agreement = agreement._id;
    await proposal.save();

    await createNotification({
      userId: proposal.label,
      type: NOTIFICATION_TYPE.AGREEMENT,
      title: `Proposal accepted for "${submission.title}"`,
      body: 'The artist accepted your terms. An agreement record is ready — awaiting the artist signature.',
      link: `/agreements/${agreement._id}`,
      email: true,
    });

    await recordAudit(req, {
      action: 'proposal.accepted',
      entityType: 'Proposal',
      entityId: proposal._id,
      meta: { agreement: String(agreement._id) },
    });

    res.json({
      proposal: toProposalDTO(proposal, { songTitle: submission.title }),
      agreementId: String(agreement._id),
      message: 'Terms accepted. Sign the agreement to make it effective.',
    });
  }),
);

router.post(
  '/:id/decline',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(z.object({ note: z.string().trim().max(1000).optional() }), req.body);
    const { proposal, isArtist, isLabel } = await loadParticipantProposal(id, req.user);
    if (!isArtist && !isLabel) throw forbidden('Only the two parties can respond.');
    if (![PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status)) {
      throw conflict('This proposal is already closed.');
    }

    proposal.status = PROPOSAL_STATUS.DECLINED;
    proposal.respondedAt = new Date();
    await proposal.save();

    const submission = await Submission.findById(proposal.submission?._id ?? proposal.submission);
    if (submission?.status === SUBMISSION_STATUS.NEGOTIATION) {
      await transitionStatus(submission, SUBMISSION_STATUS.LABEL_INTERESTED, req.user, {
        note: 'Proposal declined',
        req,
      });
    }

    await createNotification({
      userId: isArtist ? proposal.label : proposal.artist,
      type: NOTIFICATION_TYPE.PROPOSAL,
      title: `Proposal declined for "${proposal.songTitle}"`,
      body: data.note || 'The other party declined the proposal.',
      link: `/proposals/${proposal._id}`,
      email: true,
    });

    await recordAudit(req, {
      action: 'proposal.declined',
      entityType: 'Proposal',
      entityId: proposal._id,
      meta: { note: data.note || '' },
    });

    res.json({ proposal: toProposalDTO(proposal) });
  }),
);

router.post(
  '/:id/withdraw',
  authenticate,
  requireRole(ROLES.LABEL),
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { proposal } = await loadParticipantProposal(id, req.user);
    if (![PROPOSAL_STATUS.PROPOSED, PROPOSAL_STATUS.COUNTERED].includes(proposal.status)) {
      throw conflict('Only an open proposal can be withdrawn.');
    }
    proposal.status = PROPOSAL_STATUS.WITHDRAWN;
    proposal.respondedAt = new Date();
    await proposal.save();

    const submission = await Submission.findById(proposal.submission?._id ?? proposal.submission);
    if (submission?.status === SUBMISSION_STATUS.NEGOTIATION) {
      await transitionStatus(submission, SUBMISSION_STATUS.LABEL_INTERESTED, req.user, {
        note: 'Label withdrew the proposal',
        req,
      });
    }

    await createNotification({
      userId: proposal.artist,
      type: NOTIFICATION_TYPE.PROPOSAL,
      title: `Proposal withdrawn for "${proposal.songTitle}"`,
      body: `${proposal.labelName} withdrew their proposal.`,
      link: `/artist/submissions/${proposal.submission?._id ?? proposal.submission}`,
    });

    res.json({ proposal: toProposalDTO(proposal) });
  }),
);

export default router;
