'use strict';
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { connectDb, disconnectDb } = require('../src/config/db');
const seed = require('../src/seed');
const { outbox } = require('../src/services/mailer');

const api = () => request(app);
const PASSWORD = 'Passw0rd1';

async function setup() {
  await connectDb();
  await mongoose.connection.dropDatabase();
  await seed();
}
const teardown = async () => { await mongoose.connection.dropDatabase(); await disconnectDb(); };

const lastCode = () => { const m = outbox[outbox.length - 1]?.text.match(/\b(\d{6})\b/); return m && m[1]; };

let counter = 0;
const newUser = (over = {}) => {
  counter += 1;
  return { fullName: 'Wanjiru Kamau', email: `user${counter}_${Date.now()}@students.ku.ac.ke`, phone: `07${String(10000000 + counter + Math.floor(Math.random() * 80000000)).slice(0, 8)}`, password: PASSWORD, ...over };
};

// Registers, verifies and logs in. Returns { user, email, tokens... }.
async function makeVerifiedUser(over = {}) {
  const u = newUser(over);
  await api().post('/api/v1/auth/register').send(u).expect(201);
  await api().post('/api/v1/auth/verify').send({ email: u.email, code: lastCode() }).expect(200);
  const res = await api().post('/api/v1/auth/login').send({ email: u.email, password: u.password }).expect(200);
  return { ...u, ...res.body.data, auth: { Authorization: `Bearer ${res.body.data.accessToken}` } };
}

module.exports = { api, setup, teardown, lastCode, newUser, makeVerifiedUser, PASSWORD, outbox };
