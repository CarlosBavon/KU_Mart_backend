'use strict';
// All /api/v1 routes are registered here. New modules are added as the build progresses.
const router = require('express').Router();

router.get('/health', (req, res) => res.json({ success: true, message: 'KU Mart API is running', data: { time: new Date().toISOString() } }));
router.use('/auth', require('./auth/auth.routes'));
router.use('/users', require('./users/users.routes'));

module.exports = router;
