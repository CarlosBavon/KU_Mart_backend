'use strict';
const router = require('express').Router();
const { z } = require('zod');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/respond');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const User = require('../../models/User');
const ApiError = require('../../utils/ApiError');
const { isKenyanPhone, normalizePhone } = require('../../utils/phone');

// Only these fields can be edited by the user. role, email, status, etc. are NOT here on purpose.
const updateMe = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  phone: z.string().refine(isKenyanPhone, 'Enter a valid Kenyan phone number.').transform(normalizePhone).optional(),
  school: z.string().trim().max(80).optional(),
  yearOfStudy: z.string().trim().max(20).optional(),
  regNo: z.string().trim().max(40).optional(),
  meetupPoint: z.string().trim().max(80).optional(),
  profileImage: z.string().url().max(500).optional(),
  notificationPrefs: z.object({
    orderUpdates: z.boolean().optional(), newMessages: z.boolean().optional(),
    priceDrops: z.boolean().optional(), twoStepSignIn: z.boolean().optional(),
  }).optional(),
});

router.use(authenticate);

router.get('/me', (req, res) => ok(res, req.user.toPublic()));

router.patch('/me', validate({ body: updateMe }), asyncHandler(async (req, res) => {
  const { notificationPrefs, phone, ...rest } = req.valid.body;
  if (phone && phone !== req.user.phone) {
    if (await User.exists({ phone, _id: { $ne: req.user._id } })) throw ApiError.conflict('That phone number is already in use.', 'PHONE_EXISTS');
    req.user.phone = phone; req.user.phoneVerified = false;
  }
  Object.assign(req.user, rest);
  if (notificationPrefs) Object.assign(req.user.notificationPrefs, notificationPrefs);
  await req.user.save();
  ok(res, req.user.toPublic(), 'Profile updated.');
}));

module.exports = router;
