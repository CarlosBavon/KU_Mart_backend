'use strict';
const nodemailer = require('nodemailer');
const env = require('../config/env');

// Development/test: no SMTP configured -> emails are printed (and kept in `outbox` for tests).
const outbox = [];
let transporter = null;
if (env.smtp.host) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
}

async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    outbox.push({ to, subject, text });
    if (!env.isTest) console.log(`\n[mail] To: ${to}\n[mail] Subject: ${subject}\n[mail] ${text}\n`);
    return;
  }
  await transporter.sendMail({ from: env.smtp.from, to, subject, text, html });
}

const codeMail = (to, name, code, purpose) => {
  const verify = purpose === 'verify_email';
  const subject = verify ? 'Your KU Mart verification code' : 'Your KU Mart password reset code';
  const lead = verify ? 'Use this code to verify your KU Mart account' : 'Use this code to reset your KU Mart password';
  const text = `Hi ${name.split(' ')[0]},\n\n${lead}:\n\n    ${code}\n\nIt expires in ${env.otp.ttlMinutes} minutes. If you did not ask for this, ignore this email. KU Mart staff will never ask for this code.`;
  const html = `<p>Hi ${name.split(' ')[0]},</p><p>${lead}:</p><p style="font-size:28px;letter-spacing:6px"><b>${code}</b></p><p>It expires in ${env.otp.ttlMinutes} minutes. If you did not ask for this, ignore this email. KU Mart staff will never ask for this code.</p>`;
  return sendMail({ to, subject, text, html });
};

module.exports = { sendMail, codeMail, outbox };
