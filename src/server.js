'use strict';
const env = require('./config/env');
const { connectDb } = require('./config/db');
const app = require('./app');

(async () => {
  await connectDb();
  console.log('MongoDB connected');
  app.listen(env.port, () => console.log(`KU Mart API listening on http://localhost:${env.port}/api/v1`));
})().catch((e) => { console.error('Failed to start:', e.message); process.exit(1); });

process.on('unhandledRejection', (e) => console.error('Unhandled rejection:', e));
