'use strict';
const { Schema, model } = require('mongoose');

module.exports = model('University', new Schema({
  name: { type: String, required: true, trim: true },
  shortName: { type: String, required: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true },
  emailDomain: { type: String, required: true, lowercase: true, trim: true }, // e.g. ku.ac.ke (matches students.ku.ac.ke too)
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true }));
