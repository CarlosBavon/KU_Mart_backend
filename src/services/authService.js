'use strict';
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const User = require('../models/User');
const University = require('../models/University');
const ApiError = require('../utils/ApiError');
const otp = require('./otpService');
const tokens = require('./tokenService');

const BCRYPT_COST = env.isTest ? 4 : 12;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST); // equalises timing for unknown emails

const hash = (pw) => bcrypt.hash(pw, BCRYPT_COST);

// The university is derived from the email domain; users cannot pick it.
async function universityForEmail(email) {
  const domain = email.split('@')[1];
  const unis = await University.find({ status: 'active' });
  return unis.find((u) => domain === u.emailDomain || domain.endsWith(`.${u.emailDomain}`));
}

async function register({ fullName, email, phone, password }) {
  const university = await universityForEmail(email);
  if (!university) {
    throw ApiError.badRequest('Use your university email (e.g. name@students.ku.ac.ke).', 'INVALID_EMAIL_DOMAIN',
      [{ field: 'email', message: 'Use your university email (e.g. name@students.ku.ac.ke).' }]);
  }
  const passwordHash = await hash(password);

  const phoneOwner = await User.findOne({ phone });
  let user = await User.findOne({ email }).select('+passwordHash');

  if (user?.emailVerified) throw ApiError.conflict('An account with this email already exists.', 'EMAIL_EXISTS');
  if (phoneOwner && (!user || String(phoneOwner._id) !== String(user._id))) {
    throw ApiError.conflict('That phone number is already in use.', 'PHONE_EXISTS');
  }

  if (user) {
    // Unverified account re-registering: refresh details so nobody can squat an email address.
    Object.assign(user, { fullName, phone, passwordHash });
    await user.save();
  } else {
    user = await User.create({ universityId: university._id, fullName, email, phone, passwordHash, role: 'buyer' });
  }
  const devCode = await otp.issue(user, 'verify_email', { enforceCooldown: false });
  return { user, devCode };
}

async function verifyEmail({ email, code }) {
  const user = await User.findOne({ email });
  // Same answer whether or not the account exists.
  if (!user) throw ApiError.badRequest('Invalid code.', 'INVALID_CODE');
  if (user.emailVerified) return user;
  await otp.consume(user, 'verify_email', code);
  user.emailVerified = true;
  await user.save();
  return user;
}

async function resendVerification({ email }) {
  const user = await User.findOne({ email });
  if (!user || user.emailVerified) return undefined; // never reveal which emails exist
  return otp.issue(user, 'verify_email');
}

async function login({ email, password }, req) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (user?.lockUntil && user.lockUntil > new Date()) {
    throw ApiError.tooMany('Too many failed attempts. Try again in a few minutes.', 'ACCOUNT_LOCKED');
  }
  const match = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !match) {
    if (user) {
      user.failedLoginCount += 1;
      if (user.failedLoginCount >= env.login.maxFailures) {
        user.lockUntil = new Date(Date.now() + env.login.lockMinutes * 60 * 1000);
        user.failedLoginCount = 0;
      }
      await user.save();
    }
    throw ApiError.unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');
  }
  if (user.accountStatus !== 'active') throw ApiError.forbidden('Your account has been suspended. Contact support.', 'ACCOUNT_SUSPENDED');
  if (!user.emailVerified) throw ApiError.forbidden('Please verify your email to sign in.', 'EMAIL_NOT_VERIFIED');

  user.failedLoginCount = 0; user.lockUntil = undefined; user.lastLoginAt = new Date();
  await user.save();
  const session = await tokens.startSession(user, req);
  return { user, ...session };
}

async function forgotPassword({ email }) {
  const user = await User.findOne({ email });
  if (!user || !user.emailVerified || user.accountStatus !== 'active') return undefined;
  try { return await otp.issue(user, 'reset_password'); }
  catch (e) { if (e.errorCode === 'OTP_COOLDOWN') return undefined; throw e; }
}

async function resetPassword({ email, code, password }) {
  const user = await User.findOne({ email });
  if (!user) throw ApiError.badRequest('Invalid code.', 'INVALID_CODE');
  await otp.consume(user, 'reset_password', code);
  user.passwordHash = await hash(password);
  user.failedLoginCount = 0; user.lockUntil = undefined;
  await user.save();
  await tokens.revokeAll(user._id); // sign out everywhere
}

async function changePassword(user, { currentPassword, newPassword }) {
  const full = await User.findById(user._id).select('+passwordHash');
  if (!(await bcrypt.compare(currentPassword, full.passwordHash))) {
    throw ApiError.badRequest('Current password is incorrect.', 'INVALID_CREDENTIALS', [{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
  }
  full.passwordHash = await hash(newPassword);
  await full.save();
  await tokens.revokeAll(user._id);
}

module.exports = { hash, register, verifyEmail, resendVerification, login, forgotPassword, resetPassword, changePassword };
