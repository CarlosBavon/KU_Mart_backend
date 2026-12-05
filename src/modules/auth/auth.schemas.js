'use strict';
const { z } = require('zod');
const { isKenyanPhone, normalizePhone } = require('../../utils/phone');

const email = z.string({ required_error: 'Email is required.' }).trim().toLowerCase().email('Enter a valid email address.').max(120);
const password = z.string({ required_error: 'Password is required.' })
  .min(8, 'Use at least 8 characters.').max(72, 'Password is too long.')
  .regex(/[a-z]/, 'Add a lowercase letter.').regex(/[A-Z]/, 'Add an uppercase letter.').regex(/\d/, 'Add a number.');
const phone = z.string({ required_error: 'Phone is required.' }).refine(isKenyanPhone, 'Enter a valid Kenyan phone number.').transform(normalizePhone);
const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.');

module.exports = {
  register: z.object({
    fullName: z.string({ required_error: 'Full name is required.' }).trim().min(2, 'Enter your full name.').max(80)
      .refine((v) => v.split(/\s+/).length >= 2, 'Enter your first and last name.'),
    email, phone, password,
  }),
  verify: z.object({ email, code }),
  resend: z.object({ email }),
  login: z.object({ email, password: z.string().min(1, 'Password is required.').max(72) }),
  refresh: z.object({ refreshToken: z.string().min(10) }),
  logout: z.object({ refreshToken: z.string().min(10).optional() }),
  forgot: z.object({ email }),
  reset: z.object({ email, code, password }),
  changePassword: z.object({ currentPassword: z.string().min(1).max(72), newPassword: password }),
};
