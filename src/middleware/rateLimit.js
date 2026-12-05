'use strict';
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const make = (windowMs, limit, message) => rateLimit({
  windowMs, limit, standardHeaders: true, legacyHeaders: false,
  skip: () => env.isTest,
  handler: (req, res) => res.status(429).json({ success: false, message, errorCode: 'RATE_LIMITED' }),
});

module.exports = {
  api: make(60 * 1000, 300, 'Too many requests. Slow down.'),
  auth: make(15 * 60 * 1000, 30, 'Too many attempts. Try again in a few minutes.'),
  otp: make(15 * 60 * 1000, 10, 'Too many code requests. Try again later.'),
};
