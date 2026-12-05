'use strict';
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const RefreshToken = require('../models/RefreshToken');
const ApiError = require('../utils/ApiError');
const { randomToken, sha256 } = require('../utils/crypto');

const signAccess = (user) => jwt.sign({ sub: String(user._id), role: user.role }, env.jwtAccessSecret, { expiresIn: env.accessTtl });

async function issueRefresh(user, req, family = randomToken(12)) {
  const token = randomToken(48);
  await RefreshToken.create({
    userId: user._id, tokenHash: sha256(token), family,
    expiresAt: new Date(Date.now() + env.refreshDays * 86400 * 1000),
    userAgent: (req.headers['user-agent'] || '').slice(0, 200), ip: req.ip,
  });
  return { token, family };
}

async function startSession(user, req) {
  const { token } = await issueRefresh(user, req);
  return { accessToken: signAccess(user), refreshToken: token };
}

// Rotation: every refresh returns a NEW refresh token and retires the old one.
// If a retired token shows up again, assume theft and revoke the whole session family.
async function rotate(rawToken, req, loadUser) {
  const stored = await RefreshToken.findOne({ tokenHash: sha256(rawToken) });
  if (!stored) throw ApiError.unauthorized('Session expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');
  if (stored.revokedAt) {
    await RefreshToken.updateMany({ family: stored.family, revokedAt: null }, { revokedAt: new Date() });
    throw ApiError.unauthorized('Session expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');
  }
  if (stored.expiresAt < new Date()) throw ApiError.unauthorized('Session expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');

  const user = await loadUser(stored.userId);
  if (!user || user.accountStatus !== 'active') throw ApiError.unauthorized('Account is not available.', 'INVALID_REFRESH_TOKEN');

  // Atomically retire the old token; if two requests race, only one wins.
  const claimed = await RefreshToken.updateOne({ _id: stored._id, revokedAt: null }, { revokedAt: new Date() });
  if (claimed.modifiedCount !== 1) throw ApiError.unauthorized('Session expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');

  const next = await issueRefresh(user, req, stored.family);
  await RefreshToken.updateOne({ _id: stored._id }, { replacedBy: sha256(next.token) });
  return { accessToken: signAccess(user), refreshToken: next.token };
}

const revokeOne = (rawToken) => RefreshToken.updateOne({ tokenHash: sha256(rawToken), revokedAt: null }, { revokedAt: new Date() });
const revokeAll = (userId) => RefreshToken.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });

module.exports = { signAccess, startSession, rotate, revokeOne, revokeAll };
