import { Router } from 'express';
import { z } from 'zod';
import Agreement from '../models/Agreement.js';
import Proposal from '../models/Proposal.js';
import Submission from '../models/Submission.js';
import { AGREEMENT_STATUS, NOTIFICATION_TYPE, ROLES, SUBMISSION_STATUS } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { conflict, forbidden, notFound } from '../utils/httpError.js';
import { objectId, parseSchema } from '../utils/validation.js';
import { toAgreementDTO } from '../services/serializers.js';
import { transitionStatus } from '../services/workflow.js';
import { createNotification } from '../services/notifications.js';
import { recordAudit } from '../services/audit.js';

const router = Router();

const ARTIST_SIGNATURE = [
  'I have read the terms of this agreement and consent to the licence described above.',
  'I retain ownership of my copyright and masters; no ownership is transferred by signing.',
].join(' ');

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
    const agreements = await Agreement.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ items: agreements.map((agreement) => toAgreementDTO(agreement)) });
  }),
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const agreement = await Agreement.findById(id);
    if (!agreement) throw notFound('Agreement not found.');

    const isArtist = String(agreement.artist) === String(req.user._id);
    const isLabel = String(agreement.label) === String(req.user._id);
    if (!isArtist && !isLabel && req.user.role !== ROLES.ADMIN) {
      throw forbidden('You are not a party to this agreement.');
    }

    res.json({
      agreement: toAgreementDTO(agreement),
      permissions: {
        canSign:
          isArtist &&
          agreement.status === AGREEMENT_STATUS.PENDING_ARTIST_CONSENT &&
          !agreement.consents?.artist?.at,
        canTerminate: (isArtist || isLabel) && agreement.status === AGREEMENT_STATUS.ACTIVE,
        isParty: isArtist || isLabel,
      },
      signatureText: ARTIST_SIGNATURE,
    });
  }),
);

/** Artist signs: records consent, activates the agreement and closes the submission. */
router.post(
  '/:id/consent',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(
      z.object({
        accept: z.literal(true),
      }),
      req.body,
    );
    void data;

    const agreement = await Agreement.findById(id);
    if (!agreement) throw notFound('Agreement not found.');
    if (String(agreement.artist) !== String(req.user._id)) {
      throw forbidden('Only the artist can sign this agreement.');
    }
    if (agreement.status !== AGREEMENT_STATUS.PENDING_ARTIST_CONSENT) {
      throw conflict('This agreement is not awaiting your signature.');
    }

    agreement.consents.artist = {
      user: req.user._id,
      name: req.user.name,
      at: new Date(),
      ip: req.ip || '',
      statement: ARTIST_SIGNATURE,
    };
    agreement.status = AGREEMENT_STATUS.ACTIVE;
    agreement.effectiveAt = new Date();
    agreement.expiresAt =
      agreement.terms?.termMonths > 0
        ? new Date(Date.now() + agreement.terms.termMonths * 30 * 24 * 60 * 60 * 1000)
        : null;
    agreement.audit.push({
      action: 'agreement.signed',
      by: req.user._id,
      byRole: req.user.role,
      note: 'Artist signature recorded. Ownership retained by the artist.',
    });
    await agreement.save();

    const submission = await Submission.findById(agreement.submission);
    if (submission?.isOpen) {
      submission.closedReason = 'Agreement signed';
      await transitionStatus(submission, SUBMISSION_STATUS.CLOSED, req.user, {
        note: `Agreement ${agreement._id} signed`,
        req,
      });
    }

    await createNotification({
      userId: agreement.label,
      type: NOTIFICATION_TYPE.AGREEMENT,
      title: `Agreement signed for "${agreement.songTitle}"`,
      body: `${req.user.name} signed the agreement. You can now proceed with release planning.`,
      link: `/agreements/${agreement._id}`,
      email: true,
    });

    await recordAudit(req, {
      action: 'agreement.signed',
      entityType: 'Agreement',
      entityId: agreement._id,
      meta: { dealType: agreement.dealType, terms: agreement.terms },
    });

    res.json({ agreement: toAgreementDTO(agreement) });
  }),
);

/** Either party terminates an active agreement; the audit trail keeps the history. */
router.post(
  '/:id/terminate',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(z.object({ reason: z.string().trim().max(1000).optional() }), req.body);
    const agreement = await Agreement.findById(id);
    if (!agreement) throw notFound('Agreement not found.');

    const isParty =
      String(agreement.artist) === String(req.user._id) ||
      String(agreement.label) === String(req.user._id);
    if (!isParty && req.user.role !== ROLES.ADMIN) throw forbidden('You are not a party to this agreement.');
    if (agreement.status !== AGREEMENT_STATUS.ACTIVE) {
      throw conflict('Only an active agreement can be terminated.');
    }

    agreement.status = AGREEMENT_STATUS.TERMINATED;
    agreement.audit.push({
      action: 'agreement.terminated',
      by: req.user._id,
      byRole: req.user.role,
      note: data.reason || 'Terminated by a party',
    });
    await agreement.save();

    const otherParty =
      String(agreement.artist) === String(req.user._id) ? agreement.label : agreement.artist;
    await createNotification({
      userId: otherParty,
      type: NOTIFICATION_TYPE.AGREEMENT,
      title: `Agreement terminated for "${agreement.songTitle}"`,
      body: data.reason || 'The agreement has been terminated.',
      link: `/agreements/${agreement._id}`,
      email: true,
    });

    await recordAudit(req, {
      action: 'agreement.terminated',
      entityType: 'Agreement',
      entityId: agreement._id,
      meta: { reason: data.reason || '' },
    });

    res.json({ agreement: toAgreementDTO(agreement) });
  }),
);

/** Read-only proposal snapshot for the agreement page. */
router.get(
  '/:id/proposal',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const agreement = await Agreement.findById(id);
    if (!agreement) throw notFound('Agreement not found.');
    if (
      String(agreement.artist) !== String(req.user._id) &&
      String(agreement.label) !== String(req.user._id) &&
      req.user.role !== ROLES.ADMIN
    ) {
      throw forbidden('You are not a party to this agreement.');
    }
    const proposal = await Proposal.findById(agreement.proposal);
    res.json({ proposal: proposal ? proposal.toJSON() : null });
  }),
);

export default router;
