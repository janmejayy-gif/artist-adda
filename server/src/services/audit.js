import AuditLog from '../models/AuditLog.js';

/**
 * Append an audit entry for a sensitive action. Never throws into the request
 * path — a logging failure must not take down the operation it describes.
 */
export async function recordAudit(req, { action, entityType = '', entityId = null, meta = null }) {
  try {
    await AuditLog.create({
      actor: req?.user?._id ?? null,
      actorRole: req?.user?.role ?? 'anonymous',
      actorEmail: req?.user?.email ?? '',
      action,
      entityType,
      entityId: entityId || null,
      meta,
      ip: req?.ip || req?.headers?.['x-forwarded-for']?.toString().split(',')[0]?.trim() || '',
      userAgent: (req?.headers?.['user-agent'] || '').slice(0, 300),
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[audit] failed to record entry:', error.message);
  }
}

export default recordAudit;
