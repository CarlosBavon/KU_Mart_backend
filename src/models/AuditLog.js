'use strict';
const { Schema, model } = require('mongoose');

// Who did what, to what, when, and why. Append-only: there is no update or delete route.
const schema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  action: { type: String, required: true, index: true },   // e.g. SELLER_APPROVED, USER_SUSPENDED
  targetType: String,
  targetId: Schema.Types.ObjectId,
  details: Schema.Types.Mixed,
  ipHash: String,
}, { timestamps: { createdAt: true, updatedAt: false } });

schema.index({ createdAt: -1 });
module.exports = model('AuditLog', schema);
