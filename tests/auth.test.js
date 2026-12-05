'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, lastCode, newUser, makeVerifiedUser, PASSWORD } = require('./helpers');

before(setup);
after(teardown);

const A = '/api/v1/auth';

test('health check works', async () => {
  const r = await api().get('/api/v1/health').expect(200);
  assert.equal(r.body.success, true);
});

test('register: validation errors come back as {field,message}', async () => {
  const r = await api().post(`${A}/register`).send({ fullName: 'X', email: 'nope', phone: '123', password: 'abc' }).expect(400);
  assert.equal(r.body.errorCode, 'VALIDATION_ERROR');
  const fields = r.body.errors.map((e) => e.field).sort();
  assert.deepEqual(fields, ['email', 'fullName', 'password', 'phone']);
});

test('register: non-university email is rejected', async () => {
  const r = await api().post(`${A}/register`).send(newUser({ email: 'someone@gmail.com' })).expect(400);
  assert.equal(r.body.errorCode, 'INVALID_EMAIL_DOMAIN');
});

test('full flow: register -> blocked login -> wrong code -> verify -> login -> me', async () => {
  const u = newUser();
  const reg = await api().post(`${A}/register`).send(u).expect(201);
  assert.equal(reg.body.data.email, u.email);

  let r = await api().post(`${A}/login`).send({ email: u.email, password: u.password }).expect(403);
  assert.equal(r.body.errorCode, 'EMAIL_NOT_VERIFIED');

  r = await api().post(`${A}/verify`).send({ email: u.email, code: '000000' }).expect(400);
  assert.equal(r.body.errorCode, 'INVALID_CODE');

  await api().post(`${A}/verify`).send({ email: u.email, code: lastCode() }).expect(200);

  r = await api().post(`${A}/login`).send({ email: u.email, password: u.password }).expect(200);
  assert.ok(r.body.data.accessToken && r.body.data.refreshToken);
  assert.equal(r.body.data.user.role, 'buyer');
  assert.equal(r.body.data.user.passwordHash, undefined);

  const me = await api().get('/api/v1/users/me').set('Authorization', `Bearer ${r.body.data.accessToken}`).expect(200);
  assert.equal(me.body.data.email, u.email);
});

test('duplicate email and phone are rejected once verified', async () => {
  const u = await makeVerifiedUser();
  let r = await api().post(`${A}/register`).send(newUser({ email: u.email })).expect(409);
  assert.equal(r.body.errorCode, 'EMAIL_EXISTS');
  r = await api().post(`${A}/register`).send(newUser({ phone: u.phone })).expect(409);
  assert.equal(r.body.errorCode, 'PHONE_EXISTS');
});

test('a code cannot be reused and is locked after too many wrong attempts', async () => {
  const u = newUser();
  await api().post(`${A}/register`).send(u).expect(201);
  const good = lastCode();
  for (let i = 0; i < 5; i += 1) await api().post(`${A}/verify`).send({ email: u.email, code: '111111' }).expect(400);
  const r = await api().post(`${A}/verify`).send({ email: u.email, code: good }).expect(429);
  assert.equal(r.body.errorCode, 'TOO_MANY_ATTEMPTS');
  // requesting a new code unlocks the flow
  await api().post(`${A}/resend-verification`).send({ email: u.email }).expect(200);
  await api().post(`${A}/verify`).send({ email: u.email, code: lastCode() }).expect(200);
  await api().post(`${A}/verify`).send({ email: u.email, code: lastCode() }).expect(200); // already verified: idempotent
});

test('privilege escalation: role cannot be set at registration or via profile update', async () => {
  const u = newUser({ role: 'super_admin' });
  await api().post(`${A}/register`).send(u).expect(201);
  await api().post(`${A}/verify`).send({ email: u.email, code: lastCode() }).expect(200);
  const login = await api().post(`${A}/login`).send({ email: u.email, password: u.password }).expect(200);
  assert.equal(login.body.data.user.role, 'buyer');
  const h = { Authorization: `Bearer ${login.body.data.accessToken}` };
  const r = await api().patch('/api/v1/users/me').set(h).send({ role: 'admin', emailVerified: false, accountStatus: 'suspended', fullName: 'New Name' }).expect(200);
  assert.equal(r.body.data.role, 'buyer');
  assert.equal(r.body.data.fullName, 'New Name');
});

test('protected routes reject missing/invalid tokens', async () => {
  await api().get('/api/v1/users/me').expect(401);
  const r = await api().get('/api/v1/users/me').set('Authorization', 'Bearer garbage').expect(401);
  assert.equal(r.body.errorCode, 'INVALID_TOKEN');
});

test('refresh rotates tokens and reuse of an old token revokes the session', async () => {
  const u = await makeVerifiedUser();
  const r1 = await api().post(`${A}/refresh`).send({ refreshToken: u.refreshToken }).expect(200);
  assert.notEqual(r1.body.data.refreshToken, u.refreshToken);
  // replaying the OLD token = theft signal
  await api().post(`${A}/refresh`).send({ refreshToken: u.refreshToken }).expect(401);
  // ...which also kills the new token from the same family
  await api().post(`${A}/refresh`).send({ refreshToken: r1.body.data.refreshToken }).expect(401);
});

test('logout revokes the refresh token', async () => {
  const u = await makeVerifiedUser();
  await api().post(`${A}/logout`).send({ refreshToken: u.refreshToken }).expect(200);
  await api().post(`${A}/refresh`).send({ refreshToken: u.refreshToken }).expect(401);
});

test('wrong password gives a generic error; 5 failures lock the account', async () => {
  const u = await makeVerifiedUser();
  let r = await api().post(`${A}/login`).send({ email: 'ghost@students.ku.ac.ke', password: 'Whatever1' }).expect(401);
  assert.equal(r.body.errorCode, 'INVALID_CREDENTIALS');
  for (let i = 0; i < 5; i += 1) await api().post(`${A}/login`).send({ email: u.email, password: 'Wrong123x' }).expect(401);
  r = await api().post(`${A}/login`).send({ email: u.email, password: PASSWORD }).expect(429);
  assert.equal(r.body.errorCode, 'ACCOUNT_LOCKED');
});

test('forgot/reset password flow, and it signs out all sessions', async () => {
  const u = await makeVerifiedUser();
  // unknown email: same response, nothing sent
  const unknown = await api().post(`${A}/forgot-password`).send({ email: 'nobody@students.ku.ac.ke' }).expect(200);
  const known = await api().post(`${A}/forgot-password`).send({ email: u.email }).expect(200);
  assert.equal(unknown.body.message, known.body.message);

  await api().post(`${A}/reset-password`).send({ email: u.email, code: '000000', password: 'NewPassw0rd1' }).expect(400);
  await api().post(`${A}/reset-password`).send({ email: u.email, code: lastCode(), password: 'NewPassw0rd1' }).expect(200);

  await api().post(`${A}/login`).send({ email: u.email, password: PASSWORD }).expect(401);
  await api().post(`${A}/login`).send({ email: u.email, password: 'NewPassw0rd1' }).expect(200);
  await api().post(`${A}/refresh`).send({ refreshToken: u.refreshToken }).expect(401); // old session killed
});

test('change password requires the current password', async () => {
  const u = await makeVerifiedUser();
  await api().post(`${A}/change-password`).set(u.auth).send({ currentPassword: 'Wrong123x', newPassword: 'Another1Pass' }).expect(400);
  await api().post(`${A}/change-password`).set(u.auth).send({ currentPassword: PASSWORD, newPassword: 'Another1Pass' }).expect(200);
  await api().post(`${A}/login`).send({ email: u.email, password: 'Another1Pass' }).expect(200);
});

test('suspended users are blocked immediately, even with a valid token', async () => {
  const u = await makeVerifiedUser();
  const User = require('../src/models/User');
  await User.updateOne({ email: u.email }, { accountStatus: 'suspended' });
  const r = await api().get('/api/v1/users/me').set(u.auth).expect(403);
  assert.equal(r.body.errorCode, 'ACCOUNT_SUSPENDED');
  await api().post(`${A}/login`).send({ email: u.email, password: u.password }).expect(403);
});

test('unknown routes and bad JSON use the standard error format', async () => {
  let r = await api().get('/api/v1/nope').expect(404);
  assert.equal(r.body.success, false);
  r = await api().post(`${A}/login`).set('Content-Type', 'application/json').send('{bad json').expect(400);
  assert.equal(r.body.errorCode, 'INVALID_JSON');
});
