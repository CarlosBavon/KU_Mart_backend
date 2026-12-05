'use strict';
const router = require('express').Router();
const c = require('./auth.controller');
const s = require('./auth.schemas');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const limits = require('../../middleware/rateLimit');

router.use(limits.auth);
router.post('/register', validate({ body: s.register }), c.register);
router.post('/verify', validate({ body: s.verify }), c.verify);
router.post('/resend-verification', limits.otp, validate({ body: s.resend }), c.resend);
router.post('/login', validate({ body: s.login }), c.login);
router.post('/refresh', validate({ body: s.refresh }), c.refresh);
router.post('/logout', validate({ body: s.logout }), c.logout);
router.post('/logout-all', authenticate, c.logoutAll);
router.post('/forgot-password', limits.otp, validate({ body: s.forgot }), c.forgot);
router.post('/reset-password', validate({ body: s.reset }), c.reset);
router.post('/change-password', authenticate, validate({ body: s.changePassword }), c.changePassword);

module.exports = router;
