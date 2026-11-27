import { ZodError } from 'zod';
import multer from 'multer';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

/** Wrap a zod schema so handlers get parsed, typed and coerced input. */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || '(root)',
        message: issue.message,
      }));
      return next(new HttpError(422, 'Please correct the highlighted fields.', { details }));
    }
    if (source === 'query') {
      Object.defineProperty(req, 'validatedQuery', { value: result.data, writable: true });
    } else {
      req[source] = result.data;
    }
    return next();
  };
}

export function notFoundHandler(req, _res, next) {
  next(new HttpError(404, `No route matches ${req.method} ${req.originalUrl}`, { code: 'NO_ROUTE' }));
}

export function errorHandler(error, req, res, _next) {
  let status = error.status || 500;
  let message = error.message || 'Something went wrong';
  let code = error.code || 'ERROR';
  let details = error.details;

  if (error instanceof ZodError) {
    status = 422;
    message = 'Please correct the highlighted fields.';
    code = 'VALIDATION_ERROR';
    details = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (error instanceof multer.MulterError) {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 422;
    code = error.code;
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'That file is larger than the upload limit.'
        : `Upload failed: ${error.message}`;
  } else if (error instanceof mongoose.Error.ValidationError) {
    status = 422;
    code = 'VALIDATION_ERROR';
    message = 'Some fields are invalid.';
    details = Object.values(error.errors).map((err) => ({
      field: err.path,
      message: err.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    status = 400;
    code = 'INVALID_ID';
    message = 'That identifier is not valid.';
  } else if (error.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    const field = Object.keys(error.keyValue || { field: '' })[0];
    message =
      field === 'song'
        ? 'This song already has an open submission.'
        : `That ${field || 'value'} is already in use.`;
    details = error.keyValue ? [{ field, message }] : undefined;
  }

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error('[error]', req.method, req.originalUrl, error);
  }

  const body = { error: { message, code } };
  if (details) body.error.details = details;
  if (!env.isProd && status >= 500) body.error.stack = error.stack;

  res.status(status).json(body);
}

export default errorHandler;
