'use strict';
const { Schema, model } = require('mongoose');

const schema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: String,
  imageUrl: String,
  icon: String,
  parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true }, // null = top level
  sortOrder: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

module.exports = model('Category', schema);
