'use strict';
const AuditLog = require('../models/AuditLog');
const { sha256 } = require('./crypto');

// Never lets an audit failure break the request, but always logs it loudly.
async function audit(req, action, { targetType, targetId, details } = {}) {
  try {
    await AuditLog.create({
      actorId: req?.user?._id, action, targetType, targetId, details,
      ipHash: req?.ip ? sha256(req.ip) : undefined,
    });
  } catch (e) { console.error('[audit] failed to write', action, e.message); }
}
module.exports = audit;
