'use strict';
const crypto = require('crypto');
const env = require('../config/env');

const sha256 = (v) => crypto.createHash('sha256').update(`${v}${env.tokenPepper}`).digest('hex');
const randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString('base64url');
const randomCode = (digits = 6) => String(crypto.randomInt(0, 10 ** digits)).padStart(digits, '0');
const safeEqual = (a, b) => {
  const A = Buffer.from(a); const B = Buffer.from(b);
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};
module.exports = { sha256, randomToken, randomCode, safeEqual };
