const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { CertificateService } = require('../src/services/certificate.service');
const ApiError = require('../src/utils/ApiError');

const config = {
  jwtSecret: 'test-secret-at-least-32-characters-long',
  jwtExpiresIn: '1h',
  frontendUrl: 'http://localhost:5173',
  demoUsers: [
    { username: 'uni', password: 'uni-pass', organization: 'Org1', mspId: 'Org1MSP', role: 'university_admin' },
    { username: 'emp', password: 'emp-pass', organization: 'Org2', mspId: 'Org2MSP', role: 'employer' }
  ],
  fabric: { channel: 'mychannel', chaincode: 'certichain', organizations: {} }
};

const initialCertificate = {
  certificateId: 'CERT-2026-001', studentId: 'STU-001', studentName: 'Sara Amrani',
  degree: 'Engineering Degree', institution: 'ENSAJ', issueDate: '2026-06-18',
  status: 'VALID', issuedBy: 'Org1MSP', transactionId: 'tx-issue-001'
};

function createHarness(overrides = {}) {
  const state = { ...initialCertificate };
  const calls = [];
  const fabric = {
    async submit(org, tx, ...args) {
      calls.push({ kind: 'submit', org, tx, args });
      if (overrides.submit) return overrides.submit({ org, tx, args, state, calls });
      if (tx === 'IssueCertificate') {
        Object.assign(state, {
          certificateId: args[0], studentId: args[1], studentName: args[2],
          degree: args[3], institution: args[4], issueDate: args[5], field: args[6], year: args[7], notes: args[8],
          status: 'VALID', issuedBy: 'Org1MSP', transactionId: 'tx-issue-001'
        });
        return { ...state };
      }
      if (tx === 'RevokeCertificate') {
        state.status = 'REVOKED'; state.revokedBy = 'Org1MSP';
        state.revocationTransactionId = 'tx-revoke-001';
        return { ...state };
      }
      throw new Error(`Unexpected submit transaction: ${tx}`);
    },
    async evaluate(org, tx, ...args) {
      calls.push({ kind: 'evaluate', org, tx, args });
      if (overrides.evaluate) return overrides.evaluate({ org, tx, args, state, calls });
      if (tx === 'ReadCertificate') return { ...state };
      if (tx === 'VerifyCertificate') return { exists: true, valid: state.status === 'VALID', certificate: { ...state } };
      if (tx === 'GetAllCertificates') return [{ ...state }];
      if (tx === 'GetCertificatesByStudent') return args[0] === state.studentId ? [{ ...state }] : [];
      throw new Error(`Unexpected evaluate transaction: ${tx}`);
    }
  };
  const certificates = new CertificateService(fabric);
  const app = createApp(config, { fabric: { close: async () => {} }, certificates });
  return { app, state, calls };
}

async function getToken(app, username, password) {
  const response = await request(app).post('/api/auth/login').send({ username, password });
  assert.equal(response.status, 200);
  return response.body.data.token;
}

const validIssueBody = {
  id: 'CERT-2026-002', studentId: 'STU-002', studentName: 'Yasmine Alaoui',
  degree: 'Cybersecurity Engineering', university: 'ENSAJ', issueDate: '2026-07-01', year: '2026',
  field: 'Cybersecurity', notes: 'Graduated with distinction'
};

test('Org1 successfully issues a certificate using the expected chaincode arguments', async () => {
  const { app, calls } = createHarness();
  const token = await getToken(app, 'uni', 'uni-pass');
  const response = await request(app).post('/api/certificates')
    .set('Authorization', `Bearer ${token}`).send(validIssueBody);

  assert.equal(response.status, 200);
  assert.equal(response.body.data.id, validIssueBody.id);
  assert.equal(response.body.data.status, 'Valid');
  assert.equal(response.body.data.year, '2026');
  assert.equal(response.body.data.studentId, validIssueBody.studentId);
  assert.deepEqual(calls.find(c => c.tx === 'IssueCertificate').args, [
    validIssueBody.id, validIssueBody.studentId, validIssueBody.studentName,
    validIssueBody.degree, validIssueBody.university, validIssueBody.issueDate,
    validIssueBody.field, validIssueBody.year, validIssueBody.notes
  ]);
});

test('Org1 successfully revokes a certificate and receives the revoked state', async () => {
  const { app, calls } = createHarness();
  const token = await getToken(app, 'uni', 'uni-pass');
  const response = await request(app).patch('/api/certificates/CERT-2026-001/revoke')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.data.certificate.status, 'Revoked');
  assert.equal(response.body.data.certificate.revokedBy, 'Org1MSP');
  assert.equal(calls.some(c => c.tx === 'RevokeCertificate' && c.org === 'Org1'), true);
});

test('both organizations can retrieve a certificate and certificates by student ID', async () => {
  const { app, calls } = createHarness();
  for (const [username, password, org] of [['uni', 'uni-pass', 'Org1'], ['emp', 'emp-pass', 'Org2']]) {
    const token = await getToken(app, username, password);
    const headers = { Authorization: `Bearer ${token}` };
    const one = await request(app).get('/api/certificates/CERT-2026-001').set(headers);
    const byStudent = await request(app).get('/api/certificates/student/STU-001').set(headers);
    assert.equal(one.status, 200);
    assert.equal(one.body.data.id, 'CERT-2026-001');
    assert.equal(byStudent.status, 200);
    assert.equal(byStudent.body.data.length, 1);
    assert.equal(byStudent.body.data[0].studentId, 'STU-001');
    assert.equal(calls.filter(c => c.org === org).length > 0, true);
  }
});

test('invalid certificate data is rejected before calling Fabric', async () => {
  const { app, calls } = createHarness();
  const token = await getToken(app, 'uni', 'uni-pass');
  const response = await request(app).post('/api/certificates')
    .set('Authorization', `Bearer ${token}`).send({ ...validIssueBody, issueDate: 'not-a-date' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.equal(calls.length, 0);
});

test('unknown certificate IDs are returned as 404', async () => {
  const { app } = createHarness({ evaluate: async () => { throw new ApiError(404, 'Certificate UNKNOWN does not exist', 'CERTIFICATE_NOT_FOUND'); } });
  const token = await getToken(app, 'emp', 'emp-pass');
  const response = await request(app).get('/api/certificates/UNKNOWN').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'CERTIFICATE_NOT_FOUND');
});

test('Fabric query failures are returned as gateway errors', async () => {
  const { app } = createHarness({ evaluate: async () => { throw new ApiError(502, 'Fabric query failed', 'FABRIC_QUERY_FAILED'); } });
  const token = await getToken(app, 'emp', 'emp-pass');
  const response = await request(app).get('/api/certificates/CERT-2026-001').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 502);
  assert.equal(response.body.error.code, 'FABRIC_QUERY_FAILED');
});

test('empty Fabric issuance response is not reported as a successful issuance', async () => {
  const { app } = createHarness({ submit: async () => null });
  const token = await getToken(app, 'uni', 'uni-pass');
  const response = await request(app).post('/api/certificates')
    .set('Authorization', `Bearer ${token}`).send(validIssueBody);
  assert.equal(response.status, 502);
  assert.equal(response.body.error.code, 'EMPTY_FABRIC_RESPONSE');
});
