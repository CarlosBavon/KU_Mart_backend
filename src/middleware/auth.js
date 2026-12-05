'use strict';
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const ROLE_RANK = { buyer: 1, seller: 2, moderator: 3, admin: 4, super_admin: 5 };
const ADMIN_ROLES = ['moderator', 'admin', 'super_admin'];

const readUser = async (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  let payload;
  try { payload = jwt.verify(header.slice(7), env.jwtAccessSecret); }
  catch (e) { throw ApiError.unauthorized(e.name === 'TokenExpiredError' ? 'Session expired.' : 'Invalid token.', e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'); }
  const user = await User.findById(payload.sub).select('-passwordHash');
  if (!user) throw ApiError.unauthorized('Account not found.', 'INVALID_TOKEN');
  if (user.accountStatus !== 'active') throw ApiError.forbidden('Your account is not active.', 'ACCOUNT_SUSPENDED');
  return user;
};

// Requires a valid access token. The user is loaded fresh from the DB on every request,
// so suspensions and role changes take effect immediately.
const authenticate = asyncHandler(async (req, res, next) => {
  const user = await readUser(req);
  if (!user) throw ApiError.unauthorized();
  req.user = user; next();
});

// Public routes that behave differently for logged-in users (e.g. "is this saved?").
const optionalAuth = asyncHandler(async (req, res, next) => {
  try { req.user = (await readUser(req)) || undefined; } catch (e) { /* treat bad token as guest */ }
  next();
});

// The backend, not the UI, decides who may do what.
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
  next();
};
const requireAdmin = (...roles) => requireRole(...(roles.length ? roles : ADMIN_ROLES));
const requireVerifiedEmail = (req, res, next) =>
  (req.user?.emailVerified ? next() : next(ApiError.forbidden('Verify your email first.', 'EMAIL_NOT_VERIFIED')));

module.exports = { authenticate, optionalAuth, requireRole, requireAdmin, requireVerifiedEmail, ROLE_RANK, ADMIN_ROLES };
