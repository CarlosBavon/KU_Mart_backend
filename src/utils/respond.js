'use strict';
// Standard success envelope used by every endpoint.
const ok = (res, data = {}, message = 'OK', status = 200, extra = {}) =>
  res.status(status).json({ success: true, message, data, ...extra });
const created = (res, data, message = 'Created') => ok(res, data, message, 201);
module.exports = { ok, created };
