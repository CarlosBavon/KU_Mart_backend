'use strict';
const asyncHandler = require('../../utils/asyncHandler');
const { ok, created } = require('../../utils/respond');
const authService = require('../../services/authService');
const tokens = require('../../services/tokenService');
const User = require('../../models/User');
const audit = require('../../utils/audit');
const { ADMIN_ROLES } = require('../../middleware/auth');

const dev = (devCode) => (devCode ? { devCode } : {});

exports.register = asyncHandler(async (req, res) => {
  const { user, devCode } = await authService.register(req.valid.body);
  created(res, { email: user.email, ...dev(devCode) }, 'Account created. We sent a 6-digit code to your email.');
});

exports.verify = asyncHandler(async (req, res) => {
  await authService.verifyEmail(req.valid.body);
  ok(res, { verified: true }, 'Email verified. You can sign in now.');
});

exports.resend = asyncHandler(async (req, res) => {
  const devCode = await authService.resendVerification(req.valid.body);
  ok(res, dev(devCode), 'If the account exists and is not verified, a new code has been sent.');
});

exports.login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login(req.valid.body, req);
  if (ADMIN_ROLES.includes(user.role)) { req.user = user; await audit(req, 'ADMIN_LOGIN', { targetType: 'user', targetId: user._id }); }
  ok(res, { user: user.toPublic(), accessToken, refreshToken }, 'Login successful');
});

exports.refresh = asyncHandler(async (req, res) => {
  const session = await tokens.rotate(req.valid.body.refreshToken, req, (id) => User.findById(id));
  ok(res, session, 'Token refreshed');
});

exports.logout = asyncHandler(async (req, res) => {
  if (req.valid.body.refreshToken) await tokens.revokeOne(req.valid.body.refreshToken);
  ok(res, {}, 'Signed out.');
});

exports.logoutAll = asyncHandler(async (req, res) => {
  await tokens.revokeAll(req.user._id);
  ok(res, {}, 'Signed out of all devices.');
});

exports.forgot = asyncHandler(async (req, res) => {
  const devCode = await authService.forgotPassword(req.valid.body);
  ok(res, dev(devCode), 'If that email has an account, we sent a reset code.');
});

exports.reset = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.valid.body);
  ok(res, {}, 'Password updated. Sign in with your new password.');
});

exports.changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user, req.valid.body);
  ok(res, {}, 'Password changed. Please sign in again.');
});
