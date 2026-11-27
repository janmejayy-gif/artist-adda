/** An error with an HTTP status and a stable machine-readable code. */
export class HttpError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code || defaultCode(status);
    this.details = details;
    this.expose = true;
  }
}

function defaultCode(status) {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHENTICATED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 413:
      return 'PAYLOAD_TOO_LARGE';
    case 422:
      return 'VALIDATION_ERROR';
    case 429:
      return 'RATE_LIMITED';
    default:
      return 'ERROR';
  }
}

export const badRequest = (message = 'Bad request', details) =>
  new HttpError(400, message, { details });
export const unauthorized = (message = 'You must sign in to continue') =>
  new HttpError(401, message);
export const forbidden = (message = 'You do not have access to this resource') =>
  new HttpError(403, message);
export const notFound = (message = 'Resource not found') => new HttpError(404, message);
export const conflict = (message, details) => new HttpError(409, message, { details });
export const validationError = (message = 'Validation failed', details) =>
  new HttpError(422, message, { details });

export default HttpError;
