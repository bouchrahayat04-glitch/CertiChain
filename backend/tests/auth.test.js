const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const config = { jwtSecret: 'test-secret-at-least-32-characters-long', jwtExpiresIn: '1h', frontendUrl: 'http://localhost:5173',
  demoUsers: [{ username:'uni', password:'uni-pass', organization:'Org1', mspId:'Org1MSP', role:'university_admin' }, { username:'emp', password:'emp-pass', organization:'Org2', mspId:'Org2MSP', role:'employer' }],
  fabric: { channel:'mychannel', chaincode:'certichain', organizations:{} } };
const certificates = {
  issue: async () => ({ id:'C1' }), list: async () => [], get: async () => ({id:'C1'}),
  verify: async () => ({exists:true,valid:true,status:'Valid'}), revoke: async () => ({id:'C1',status:'Revoked'}),
  byStudent: async () => []
};
const app = createApp(config, { fabric: { close: async()=>{} }, certificates });
async function token(username, password) {
  const r = await request(app).post('/api/auth/login').send({username,password});
  return r.body.data.token;
}
test('login returns token for valid credentials', async () => {
  const r = await request(app).post('/api/auth/login').send({username:'uni',password:'uni-pass'});
  assert.equal(r.status, 200); assert.ok(r.body.data.token);
});
test('incorrect password is rejected', async () => {
  const r = await request(app).post('/api/auth/login').send({username:'uni',password:'bad'});
  assert.equal(r.status, 401);
});
test('missing credentials are rejected', async () => {
  const r = await request(app).post('/api/auth/login').send({});
  assert.equal(r.status, 400);
});
test('expired JWT is rejected', async () => {
  const expired = jwt.sign({ username:'uni', organization:'Org1', mspId:'Org1MSP', role:'university_admin' }, config.jwtSecret, { subject:'uni', expiresIn: -1 });
  const r = await request(app).get('/api/auth/me').set('Authorization',`Bearer ${expired}`);
  assert.equal(r.status, 401);
});
test('invalid JWT is rejected', async () => {
  const r = await request(app).get('/api/auth/me').set('Authorization','Bearer nope');
  assert.equal(r.status, 401);
});
test('Org2 cannot issue or revoke', async () => {
  const jwt = await token('emp','emp-pass');
  const issue = await request(app).post('/api/certificates').set('Authorization',`Bearer ${jwt}`).send({});
  const revoke = await request(app).patch('/api/certificates/C1/revoke').set('Authorization',`Bearer ${jwt}`);
  assert.equal(issue.status, 403); assert.equal(revoke.status, 403);
});
test('both organizations can read and verify', async () => {
  for (const [username,password] of [['uni','uni-pass'],['emp','emp-pass']]) {
    const jwt = await token(username,password);
    const list = await request(app).get('/api/certificates').set('Authorization',`Bearer ${jwt}`);
    const verify = await request(app).get('/api/certificates/C1/verify').set('Authorization',`Bearer ${jwt}`);
    assert.equal(list.status, 200); assert.equal(verify.status, 200);
  }
});
