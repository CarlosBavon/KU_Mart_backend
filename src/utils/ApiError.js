'use strict';
// Every failure thrown on purpose is an ApiError so the error handler can answer in the standard format:
// { success:false, message, errorCode, errors? }
class ApiError extends Error {
  constructor(status, message, errorCode = 'ERROR', errors) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
    this.errors = errors;
  }
  static badRequest(msg, code = 'BAD_REQUEST', errors) { return new ApiError(400, msg, code, errors); }
  static unauthorized(msg = 'Not authenticated.', code = 'UNAUTHORIZED') { return new ApiError(401, msg, code); }
  static forbidden(msg = 'You do not have permission to do that.', code = 'FORBIDDEN') { return new ApiError(403, msg, code); }
  static notFound(msg = 'Not found.', code = 'NOT_FOUND') { return new ApiError(404, msg, code); }
  static conflict(msg, code = 'CONFLICT') { return new ApiError(409, msg, code); }
  static tooMany(msg = 'Too many requests. Try again later.', code = 'RATE_LIMITED') { return new ApiError(429, msg, code); }
}
module.exports = ApiError;
