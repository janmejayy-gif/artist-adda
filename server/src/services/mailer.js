import env from '../config/env.js';

let transportPromise = null;

/**
 * Mail delivery adapter.
 * - `console` (default): logs the message and is fully functional for local
 *   development; notifications still land in the in-app feed.
 * - `smtp`: real delivery through nodemailer using SMTP_* environment values.
 *
 * The interface is deliberately narrow (sendMail) so a transactional provider
 * (SES, Resend, Postmark) can be dropped in without touching callers.
 */
async function getTransport() {
  if (env.mailTransport !== 'smtp') return null;
  if (!env.smtp.host) {
    // eslint-disable-next-line no-console
    console.warn('[mail] MAIL_TRANSPORT=smtp but SMTP_HOST is missing — falling back to console.');
    return null;
  }
  if (!transportPromise) {
    transportPromise = import('nodemailer')
      .then(({ default: nodemailer }) =>
        nodemailer.createTransport({
          host: env.smtp.host,
          port: env.smtp.port,
          secure: env.smtp.secure,
          auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
        }),
      )
      .catch((error) => {
        // eslint-disable-next-line no-console
        console.warn('[mail] nodemailer unavailable, falling back to console:', error.message);
        transportPromise = null;
        return null;
      });
  }
  return transportPromise;
}

export async function sendMail({ to, subject, text, html }) {
  if (!to) return { delivered: false, reason: 'missing_recipient' };
  const transport = await getTransport();
  if (!transport) {
    // eslint-disable-next-line no-console
    console.log(`[mail:console] to=${to} subject="${subject}"\n${text || ''}`);
    return { delivered: false, reason: 'console_transport' };
  }
  try {
    await transport.sendMail({ from: env.mailFrom, to, subject, text, html });
    return { delivered: true };
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[mail] delivery failed:', error.message);
    return { delivered: false, reason: 'transport_error' };
  }
}

export function renderEmail({ heading, body, ctaLabel, ctaUrl, footer }) {
  return `<!doctype html><html><body style="margin:0;background:#0f0e11;padding:32px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#f4efe6">
  <div style="max-width:520px;margin:0 auto;background:#17161b;border:1px solid #2a2830;border-radius:14px;padding:32px">
    <p style="margin:0 0 24px;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#c9a15a">Artist Adda</p>
    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#f4efe6">${heading}</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#bdb6ab">${body}</p>
    ${
      ctaUrl
        ? `<a href="${ctaUrl}" style="display:inline-block;background:#c9a15a;color:#141317;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;font-size:14px">${ctaLabel || 'Open Artist Adda'}</a>`
        : ''
    }
    <p style="margin:28px 0 0;font-size:12px;color:#7d7770;line-height:1.6">${footer || 'You are receiving this because you have an Artist Adda account.'}</p>
  </div></body></html>`;
}

export default { sendMail, renderEmail };
