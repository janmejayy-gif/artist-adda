import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import Submission from '../models/Submission.js';
import { NOTIFICATION_TYPE, ROLES } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { messageLimiter } from '../middleware/rateLimit.js';
import { badRequest, forbidden, notFound } from '../utils/httpError.js';
import { objectId, parseSchema } from '../utils/validation.js';
import { toConversationDTO, toMessageDTO } from '../services/serializers.js';
import { assertCanViewSubmission } from '../services/access.js';
import { createNotification } from '../services/notifications.js';
import { recordAudit } from '../services/audit.js';

const router = Router();

async function loadConversation(id, user) {
  const conversation = await Conversation.findById(id);
  if (!conversation) throw notFound('Conversation not found.');
  const isParticipant = conversation.participants.some((p) => String(p) === String(user._id));
  if (!isParticipant && user.role !== ROLES.ADMIN) {
    throw forbidden('You are not part of this conversation.');
  }
  return { conversation, isParticipant };
}

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const conversations = await Conversation.find({ participants: req.user._id })
      .sort({ lastMessageAt: -1 })
      .limit(60)
      .populate('participants', 'name role avatar');

    const items = conversations.map((conversation) =>
      toConversationDTO(conversation, {
        viewerId: req.user._id,
        participants: conversation.participants,
      }),
    );

    res.json({
      items,
      unread: items.reduce((total, item) => total + item.unread, 0),
    });
  }),
);

/** Start (or reuse) a conversation. Artists and labels can talk to each other. */
router.post(
  '/',
  authenticate,
  messageLimiter,
  asyncHandler(async (req, res) => {
    const data = parseSchema(
      z.object({
        userId: objectId,
        subject: z.string().trim().max(200).optional(),
        submissionId: objectId.optional(),
        message: z.string().trim().min(1, 'Write a first message').max(4000),
      }),
      req.body,
    );

    if (String(data.userId) === String(req.user._id)) {
      throw badRequest('You cannot message yourself.');
    }
    const other = await User.findById(data.userId);
    if (!other) throw notFound('That account does not exist.');
    if (other.role === ROLES.ADMIN) throw badRequest('Platform accounts cannot be messaged directly.');

    const pair = [req.user._id, other._id];

    // A thread may only be tagged with a submission the sender is allowed to
    // see, otherwise the id alone would leak its title and status back to them
    // through GET /conversations/:id.
    if (data.submissionId) {
      const submission = await Submission.findById(data.submissionId);
      if (!submission) throw notFound('That submission does not exist.');
      await assertCanViewSubmission(req.user, submission);
    }

    let conversation = data.submissionId
      ? await Conversation.findOne({
          participants: { $all: pair, $size: 2 },
          submission: data.submissionId,
        })
      : await Conversation.findOne({ participants: { $all: pair, $size: 2 } });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: pair,
        subject: data.subject || `Conversation with ${req.user.name}`,
        submission: data.submissionId || null,
        lastMessageAt: new Date(),
      });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      body: data.message,
    });

    conversation.lastMessageAt = message.createdAt;
    conversation.lastMessagePreview = data.message.slice(0, 200);
    conversation.unread.set(String(other._id), (conversation.unread.get(String(other._id)) || 0) + 1);
    await conversation.save();

    await createNotification({
      userId: other._id,
      type: NOTIFICATION_TYPE.MESSAGE,
      title: `New message from ${req.user.name}`,
      body: data.message.slice(0, 140),
      link: `/messages/${conversation._id}`,
    });

    res.status(201).json({
      conversationId: String(conversation._id),
      message: toMessageDTO({ ...message.toObject(), sender: req.user }, req.user._id),
    });
  }),
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { conversation } = await loadConversation(id, req.user);

    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(300)
      .populate('sender', 'name role avatar');

    let submission = null;
    if (conversation.submission) {
      submission = await Submission.findById(conversation.submission)
        .select('title genre language status artist')
        .lean();
    }

    const participants = await User.find({ _id: { $in: conversation.participants } }).select(
      'name role avatar',
    );

    res.json({
      conversation: toConversationDTO(conversation, {
        viewerId: req.user._id,
        participants,
      }),
      messages: messages.map((message) => toMessageDTO(message, req.user._id)),
      submission: submission
        ? { id: String(submission._id), title: submission.title, status: submission.status, artistId: String(submission.artist) }
        : null,
      subject: conversation.subject,
    });
  }),
);

router.post(
  '/:id/messages',
  authenticate,
  messageLimiter,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const data = parseSchema(z.object({ body: z.string().trim().min(1, 'Write a message').max(4000) }), req.body);
    const { conversation, isParticipant } = await loadConversation(id, req.user);
    if (!isParticipant) throw forbidden('Only participants can send messages.');

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      body: data.body,
    });

    conversation.lastMessageAt = message.createdAt;
    conversation.lastMessagePreview = data.body.slice(0, 200);
    const others = conversation.participants.filter((p) => String(p) !== String(req.user._id));
    for (const otherId of others) {
      conversation.unread.set(String(otherId), (conversation.unread.get(String(otherId)) || 0) + 1);
    }
    await conversation.save();

    await Promise.all(
      others.map((otherId) =>
        createNotification({
          userId: otherId,
          type: NOTIFICATION_TYPE.MESSAGE,
          title: `New message from ${req.user.name}`,
          body: data.body.slice(0, 140),
          link: `/messages/${conversation._id}`,
        }),
      ),
    );

    res.status(201).json({ message: toMessageDTO({ ...message.toObject(), sender: req.user }, req.user._id) });
  }),
);

router.post(
  '/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { conversation } = await loadConversation(id, req.user);
    conversation.unread.set(String(req.user._id), 0);
    await conversation.save();

    await Message.updateMany(
      { conversation: conversation._id, readBy: { $ne: req.user._id } },
      { $push: { readBy: req.user._id } },
    );
    res.json({ ok: true });
  }),
);

router.delete(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseSchema(objectId, req.params.id);
    const { conversation, isParticipant } = await loadConversation(id, req.user);
    if (!isParticipant && req.user.role !== ROLES.ADMIN) throw forbidden();
    await Message.deleteMany({ conversation: conversation._id });
    await Conversation.deleteOne({ _id: conversation._id });
    await recordAudit(req, {
      action: 'conversation.deleted',
      entityType: 'Conversation',
      entityId: conversation._id,
    });
    res.json({ message: 'Conversation deleted.' });
  }),
);

export default router;
