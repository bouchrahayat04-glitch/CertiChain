'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const FabricService = require('../src/services/fabric.service');
const ApiError = require('../src/utils/ApiError');

const config = {
  jwtSecret: 'security-test-secret-that-is-at-least-32-characters',
  jwtExpiresIn: '1h',
  frontendUrl: 'http://localhost:5173',
  demoUsers: [
    { username: 'uni-security', password: 'uni-password', organization: 'Org1', mspId: 'Org1MSP', role: 'university_admin' },
    { username: 'emp-security', password: 'emp-password', organization: 'Org2', mspId: 'Org2MSP', role: 'employer' }
  ],
  fabric: { channel: 'mychannel', chaincode: 'certichain', organizations: {} }
};

let issueCalls = 0;
const certificateService = {
  async issue() { issueCalls += 1; return { certificate: { id: 'C1' } }; },
  async list() { return []; },
  async get() { return { id: 'C1' }; },
  async verify() { return { exists: true, valid: true }; },
  async revoke() { return { id: 'C1' }; },
  async byStudent() { return []; }
};
const app = createApp(config, { fabric: { close: async () => {} }, certificates: certificateService });

function signedToken(claims) {
  return jwt.sign({ ...claims, sub: claims.sub || claims.username }, config.jwtSecret, { expiresIn: '1h', algorithm: 'HS256' });
}

test('JWT with a forged role is rejected', async () => {
  const token = signedToken({ username: 'uni-security', organization: 'Org1', mspId: 'Org1MSP', role: 'employer' });
  const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 401);
});

test('JWT with an MSP identity that does not match the configured user is rejected', async () => {
  const token = signedToken({ username: 'uni-security', organization: 'Org1', mspId: 'Org2MSP', role: 'university_admin' });
  const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 401);
});

test('JWT subject must match its username claim', async () => {
  const token = signedToken({ sub: 'someone-else', username: 'uni-security', organization: 'Org1', mspId: 'Org1MSP', role: 'university_admin' });
  const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 401);
});

test('malformed JSON receives a controlled 400 response', async () => {
  const response = await request(app).post('/api/auth/login')
    .set('Content-Type', 'application/json').send('{"username":');
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'INVALID_JSON');
});

test('invalid calendar dates are rejected before certificate service execution', async () => {
  issueCalls = 0;
  const login = await request(app).post('/api/auth/login').send({ username: 'uni-security', password: 'uni-password' });
  const response = await request(app).post('/api/certificates')
    .set('Authorization', `Bearer ${login.body.data.token}`)
    .send({ studentId: 'S1', studentName: 'Student', degree: 'Degree', field: 'Cybersecurity', university: 'University', year: '2026', issueDate: '2026-02-31' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.equal(issueCalls, 0);
});

test('certificate fields exceeding configured limits are rejected', async () => {
  const login = await request(app).post('/api/auth/login').send({ username: 'uni-security', password: 'uni-password' });
  const response = await request(app).post('/api/certificates')
    .set('Authorization', `Bearer ${login.body.data.token}`)
    .send({ studentId: 'S1', studentName: 'S'.repeat(161), degree: 'Degree', field: 'Cybersecurity', university: 'University', year: '2026', issueDate: '2026-02-28' });
  assert.equal(response.status, 400);
});

test('disallowed CORS origins receive 403', async () => {
  const response = await request(app).get('/api/health').set('Origin', 'https://untrusted.example');
  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'CORS_ORIGIN_DENIED');
});

test('Fabric submission failures are mapped to sanitized 502 errors', async () => {
  const fake = {
    async contractFor() {
      return { async submitTransaction() { throw new Error('private peer endpoint and certificate path'); } };
    }
  };
  await assert.rejects(
    () => FabricService.prototype.submit.call(fake, 'Org1', 'IssueCertificate', 'C1'),
    error => error instanceof ApiError && error.status === 502 &&
      error.code === 'FABRIC_TRANSACTION_FAILED' &&
      error.message === 'Fabric could not complete the requested transaction'
  );
});

test('Fabric query failures are mapped to sanitized 502 errors', async () => {
  const fake = {
    async contractFor() {
      return { async evaluateTransaction() { throw new Error('private peer endpoint and certificate path'); } };
    }
  };
  await assert.rejects(
    () => FabricService.prototype.evaluate.call(fake, 'Org1', 'GetAllCertificates'),
    error => error instanceof ApiError && error.status === 502 &&
      error.code === 'FABRIC_QUERY_FAILED' &&
      error.message === 'Fabric could not complete the requested query'
  );
});

test('Fabric business errors map to stable HTTP codes', () => {
  const map = FabricService.prototype._mapTransactionError;
  const cases = [
    ['CERTIFICATE_ALREADY_EXISTS: duplicate', 409, 'CERTIFICATE_ALREADY_EXISTS'],
    ['CERTIFICATE_NOT_FOUND: missing', 404, 'CERTIFICATE_NOT_FOUND'],
    ['CERTIFICATE_ALREADY_REVOKED: already revoked', 409, 'CERTIFICATE_ALREADY_REVOKED'],
    ['NOT_AUTHORIZED: Org2 cannot issue', 403, 'NOT_AUTHORIZED'],
    ['VALIDATION_ERROR: invalid date', 400, 'VALIDATION_ERROR']
  ];
  for (const [message, status, code] of cases) {
    const error = map.call({}, new Error(message));
    assert.equal(error.status, status); assert.equal(error.code, code);
  }
});
