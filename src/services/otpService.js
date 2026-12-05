'use strict';
const env = require('../config/env');
const OtpCode = require('../models/OtpCode');
const ApiError = require('../utils/ApiError');
const { randomCode, sha256, safeEqual } = require('../utils/crypto');
const { codeMail } = require('./mailer');

// Creates and emails a fresh code. Older unused codes for the same purpose stop working.
async function issue(user, purpose, { enforceCooldown = true } = {}) {
  const last = await OtpCode.findOne({ userId: user._id, purpose }).sort({ createdAt: -1 });
  if (enforceCooldown && last && env.otp.resendCooldownSeconds > 0) {
    const wait = env.otp.resendCooldownSeconds - (Date.now() - last.createdAt.getTime()) / 1000;
    if (wait > 0) throw ApiError.tooMany(`Please wait ${Math.ceil(wait)}s before requesting another code.`, 'OTP_COOLDOWN');
  }
  await OtpCode.updateMany({ userId: user._id, purpose, usedAt: null }, { usedAt: new Date() });
  const code = randomCode(6);
  await OtpCode.create({
    userId: user._id, purpose, codeHash: sha256(`${user._id}:${purpose}:${code}`),
    expiresAt: new Date(Date.now() + env.otp.ttlMinutes * 60 * 1000),
  });
  await codeMail(user.email, user.fullName, code, purpose);
  return env.exposeDevCodes || env.isTest ? code : undefined; // only ever exposed outside production
}

// Throws unless the code is right. Counts wrong attempts and locks the code after too many.
async function consume(user, purpose, code) {
  const otp = await OtpCode.findOne({ userId: user._id, purpose, usedAt: null }).sort({ createdAt: -1 });
  if (!otp) throw ApiError.badRequest('Invalid code.', 'INVALID_CODE');
  if (otp.expiresAt < new Date()) throw ApiError.badRequest('This code has expired. Request a new one.', 'CODE_EXPIRED');
  if (otp.attempts >= env.otp.maxAttempts) throw ApiError.tooMany('Too many wrong attempts. Request a new code.', 'TOO_MANY_ATTEMPTS');

  const ok = safeEqual(otp.codeHash, sha256(`${user._id}:${purpose}:${code}`));
  if (!ok) {
    await OtpCode.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } });
    throw ApiError.badRequest('Invalid code.', 'INVALID_CODE');
  }
  // Atomic: a code can only be consumed once even under concurrent requests.
  const res = await OtpCode.updateOne({ _id: otp._id, usedAt: null }, { usedAt: new Date() });
  if (res.modifiedCount !== 1) throw ApiError.badRequest('Invalid code.', 'INVALID_CODE');
}

module.exports = { issue, consume };
