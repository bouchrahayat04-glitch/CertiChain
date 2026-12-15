const test = require('node:test');
const assert = require('node:assert/strict');
const { toFrontend } = require('../src/services/certificate.service');
test('maps chaincode fields to frontend model and derives year', () => {
  const result = toFrontend({ certificateId:'C1', studentId:'S1', studentName:'Sara', degree:'Engineering', institution:'ENSAJ',
    issueDate:'2026-06-18', status:'VALID', issuedBy:'Org1MSP', transactionId:'tx-1' });
  assert.equal(result.id, 'C1'); assert.equal(result.university, 'ENSAJ'); assert.equal(result.txId, 'tx-1');
  assert.equal(result.year, '2026'); assert.equal(result.status, 'Valid'); assert.equal(result.field, null); assert.equal(result.notes, null);
});
test('never maps revoked status to valid', () => {
  assert.equal(toFrontend({certificateId:'C2',status:'REVOKED'}).status, 'Revoked');
});
