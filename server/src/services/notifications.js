import Notification from '../models/Notification.js';
import User from '../models/User.js';
import env from '../config/env.js';
import { NOTIFICATION_TYPE } from '../config/constants.js';
import { sendMail, renderEmail } from './mailer.js';

function absoluteLink(link) {
  if (!link) return null;
  if (/^https?:\/\//i.test(link)) return link;
  const base = env.clientOrigins[0] || 'http://localhost:5173';
  return `${base.replace(/\/$/, '')}${link.startsWith('/') ? link : `/${link}`}`;
}

/**
 * Create an in-app notification and, optionally, send the matching email.
 * Email failures never break the caller.
 */
export async function createNotification({
  userId,
  type = NOTIFICATION_TYPE.SYSTEM,
  title,
  body = '',
  link = '',
  meta = null,
  email = false,
}) {
  if (!userId) return null;
  const notification = await Notification.create({ user: userId, type, title, body, link, meta });

  if (email) {
    try {
      const user = await User.findById(userId).select('email name status');
      if (user?.email) {
        await sendMail({
          to: user.email,
          subject: title,
          text: `${body}\n\n${absoluteLink(link) || ''}`,
          html: renderEmail({
            heading: title,
            body,
            ctaUrl: absoluteLink(link),
          }),
        });
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('[notify] email failed:', error.message);
    }
  }

  return notification;
}

export async function notifyMany(userIds, payload) {
  const unique = [...new Set(userIds.filter(Boolean).map(String))];
  return Promise.all(unique.map((id) => createNotification({ ...payload, userId: id })));
}

export default createNotification;
