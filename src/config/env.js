'use strict';
require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

const need = (key, devDefault) => {
  const v = process.env[key];
  if (v) return v;
  if (!isProd && devDefault !== undefined) return devDefault;
  throw new Error(`Missing required environment variable: ${key}`);
};

const env = {
  isProd,
  isTest,
  port: Number(process.env.PORT) || 5000,
  mongoUri: isTest
    ? process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/kumart_test'
    : need('MONGODB_URI', 'mongodb://127.0.0.1:27017/kumart'),
  clientUrls: (process.env.CLIENT_URLS || 'http://localhost:3000').split(',').map((s) => s.trim()).filter(Boolean),
  jwtAccessSecret: need('JWT_ACCESS_SECRET', 'dev-access-secret'),
  tokenPepper: need('TOKEN_PEPPER', 'dev-pepper'),
  accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshDays: Number(process.env.REFRESH_TOKEN_DAYS) || 30,
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'KU Mart <no-reply@kumart.co.ke>',
  },
  exposeDevCodes: !isProd && process.env.EXPOSE_DEV_CODES === 'true',
  otp: { ttlMinutes: 10, maxAttempts: 5, resendCooldownSeconds: isTest ? 0 : 60 },
  login: { maxFailures: 5, lockMinutes: 15 },
  seedAdmin: { email: process.env.SEED_ADMIN_EMAIL || 'admin@ku.ac.ke', password: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!' },
};

module.exports = env;
