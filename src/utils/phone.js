'use strict';
// Kenyan numbers are stored in the local 07XXXXXXXX / 01XXXXXXXX form.
const normalizePhone = (v = '') => {
  const d = String(v).replace(/[\s-]/g, '');
  if (/^\+254[17]\d{8}$/.test(d)) return `0${d.slice(4)}`;
  if (/^254[17]\d{8}$/.test(d)) return `0${d.slice(3)}`;
  return d;
};
const isKenyanPhone = (v) => /^0[17]\d{8}$/.test(normalizePhone(v));
// M-Pesa (Daraja) wants 2547XXXXXXXX
const toMsisdn = (v) => `254${normalizePhone(v).slice(1)}`;
module.exports = { normalizePhone, isKenyanPhone, toMsisdn };
