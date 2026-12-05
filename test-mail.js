'use strict';
// Usage:  npm run mail:test -- you@students.ku.ac.ke
// Sends one real email through the SMTP settings in .env so you can confirm delivery before going live.
const env = require('../src/config/env');
const { sendMail } = require('../src/services/mailer');

const to = process.argv[2];
if (!to) { console.error('Usage: npm run mail:test -- someone@example.com'); process.exit(1); }
if (!env.smtp.host) {
  console.error('SMTP_HOST is empty in .env, so emails are only printed, not sent. Fill in the SMTP_* settings first.');
  process.exit(1);
}

sendMail({
  to,
  subject: 'KU Mart test email',
  text: 'If you can read this, KU Mart can send verification codes. Your test code is 123456.',
}).then(() => { console.log(`Sent to ${to} via ${env.smtp.host}. Check the inbox (and spam folder).`); process.exit(0); })
  .catch((e) => { console.error('Sending failed:', e.message); process.exit(1); });
