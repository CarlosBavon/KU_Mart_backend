'use strict';
const { Schema, model } = require('mongoose');

// One-time codes for email verification and password reset. Only a hash of the code is stored.
const otpSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  purpose: { type: String, enum: ['verify_email', 'reset_password'], required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  usedAt: Date,
}, { timestamps: true });

otpSchema.index({ userId: 1, purpose: 1, createdAt: -1 });
otpSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 3600 }); // housekeeping

module.exports = model('OtpCode', otpSchema);
