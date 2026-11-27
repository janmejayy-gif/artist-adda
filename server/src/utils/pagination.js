/** Shared response helpers so every list endpoint paginates the same way. */

export function parsePagination(query, { defaultLimit = 12, maxLimit = 100 } = {}) {
  const page = Math.max(Number.parseInt(query.page ?? '1', 10) || 1, 1);
  const requested = Number.parseInt(query.limit ?? String(defaultLimit), 10) || defaultLimit;
  const limit = Math.min(Math.max(requested, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

export function paginated(items, total, { page, limit }) {
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(Math.ceil(total / limit), 1),
      hasMore: page * limit < total,
    },
  };
}

/** Escape a user-supplied string for use inside a RegExp (search safety). */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default { parsePagination, paginated, escapeRegex };
