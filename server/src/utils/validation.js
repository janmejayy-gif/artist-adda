import { z } from 'zod';
import {
  GENRES,
  LANGUAGES,
  REVIEW_STATE_VALUES,
  SUBMISSION_CATEGORIES,
  VISIBILITY_VALUES,
} from '../config/constants.js';
import { validationError } from './httpError.js';

export const objectId = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, 'That identifier is not valid');

export const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: 'Include at least one letter and one number',
  });

export const email = z.string().trim().toLowerCase().email('Enter a valid email address');

export const optionalUrl = z
  .union([z.literal(''), z.string().trim().url('Enter a valid URL (https://…)').max(500)])
  .optional();

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export const genreEnum = z.enum(GENRES);
export const languageEnum = z.enum(LANGUAGES);

export const socialsSchema = z
  .object({
    instagram: optionalUrl,
    youtube: optionalUrl,
    spotify: optionalUrl,
    soundcloud: optionalUrl,
    x: optionalUrl,
    website: optionalUrl,
  })
  .partial();

/** Parse and throw a 422 with field-level detail instead of a generic error. */
export function parseSchema(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw validationError(
      'Please correct the highlighted fields.',
      result.error.issues.map((issue) => ({
        field: issue.path.join('.') || '(root)',
        message: issue.message,
      })),
    );
  }
  return result.data;
}

export function parseQuery(schema, query) {
  return parseSchema(schema, query ?? {});
}

export const reviewStateEnum = z.enum(
  REVIEW_STATE_VALUES.filter((state) => state !== 'viewed'),
);
export const visibilityEnum = z.enum(VISIBILITY_VALUES);
export const categoryEnum = z.enum(SUBMISSION_CATEGORIES);

export default { objectId, password, email, parseSchema, parseQuery };
