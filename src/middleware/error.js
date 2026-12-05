'use strict';
const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const notFound = (req, res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = 500; let message = 'Something went wrong. Please try again.'; let errorCode = 'INTERNAL_ERROR'; let errors;

  if (err instanceof ApiError) {
    ({ status, message, errorCode, errors } = err);
  } else if (err instanceof ZodError) {
    status = 400; errorCode = 'VALIDATION_ERROR'; message = 'Please check the highlighted fields.';
    // One message per field (the first problem), which is what forms display.
    const seen = new Set();
    errors = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
      .filter((e) => (seen.has(e.field) ? false : seen.add(e.field)));
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400; errorCode = 'VALIDATION_ERROR'; message = 'Invalid data.';
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.code === 11000) {
    status = 409; errorCode = 'DUPLICATE'; const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `That ${field} is already in use.`; errors = [{ field, message }];
  } else if (err.name === 'CastError') {
    status = 400; errorCode = 'INVALID_ID'; message = 'Invalid identifier.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; errorCode = 'INVALID_JSON'; message = 'Request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413; errorCode = 'PAYLOAD_TOO_LARGE'; message = 'Request is too large.';
  }

  if (status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  const body = { success: false, message, errorCode };
  if (errors?.length) body.errors = errors;
  if (!env.isProd && status >= 500) body.stack = err.stack;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
