'use strict';
const { Schema, model } = require('mongoose');

// Refresh tokens are random strings; only their hash is stored. Each use rotates the token,
// and re-using an old one revokes the whole family (stolen-token detection).
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  family: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  replacedBy: String,
  userAgent: String,
  ip: String,
}, { timestamps: true });

schema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 3600 });

module.exports = model('RefreshToken', schema);
