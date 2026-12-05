'use strict';
const { Schema, model } = require('mongoose');

const ROLES = ['buyer', 'seller', 'moderator', 'admin', 'super_admin'];

const userSchema = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true, index: true },
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'buyer', index: true },        // only the backend changes this
  accountStatus: { type: String, enum: ['active', 'suspended', 'deactivated'], default: 'active' },
  suspensionReason: String,
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  profileImage: String,

  // Profile page fields
  school: { type: String, trim: true, maxlength: 80 },
  yearOfStudy: { type: String, trim: true, maxlength: 20 },
  regNo: { type: String, trim: true, maxlength: 40 },
  meetupPoint: { type: String, trim: true, maxlength: 80 },
  notificationPrefs: {
    orderUpdates: { type: Boolean, default: true },
    newMessages: { type: Boolean, default: true },
    priceDrops: { type: Boolean, default: true },
    twoStepSignIn: { type: Boolean, default: false },
  },

  // Brute-force protection
  failedLoginCount: { type: Number, default: 0 },
  lockUntil: Date,
  lastLoginAt: Date,
}, { timestamps: true });

// Unique phone, but only among users that have one.
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });

// Safe shape for API responses (never includes the password hash or security counters).
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id, fullName: this.fullName, email: this.email, phone: this.phone, role: this.role,
    emailVerified: this.emailVerified, phoneVerified: this.phoneVerified, accountStatus: this.accountStatus,
    profileImage: this.profileImage, school: this.school, yearOfStudy: this.yearOfStudy, regNo: this.regNo,
    meetupPoint: this.meetupPoint, notificationPrefs: this.notificationPrefs, universityId: this.universityId,
    createdAt: this.createdAt,
  };
};

module.exports = model('User', userSchema);
module.exports.ROLES = ROLES;
