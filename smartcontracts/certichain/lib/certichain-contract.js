'use strict';
const crypto = require('node:crypto');
const { Contract } = require('fabric-contract-api');

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const LIMITS = { studentId: 120, studentName: 160, degree: 160, institution: 180, field: 160, notes: 1000 };
const fail = (code, message) => { throw new Error(`${code}: ${message}`); };
const hashStudentId = value => crypto.createHash('sha256').update(value, 'utf8').digest('hex');
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
const txDate = ctx => {
  const ts = ctx.stub.getTxTimestamp();
  return new Date(Number(ts.seconds) * 1000 + Math.floor(Number(ts.nanos || 0) / 1e6)).toISOString();
};

class CertiChainContract extends Contract {
  checkUniversity(ctx) {
    if (ctx.clientIdentity.getMSPID() !== 'Org1MSP') fail('NOT_AUTHORIZED', 'Only Org1MSP can issue or revoke certificates');
  }
  checkReader(ctx) {
    if (!['Org1MSP', 'Org2MSP'].includes(ctx.clientIdentity.getMSPID())) fail('NOT_AUTHORIZED', 'Only channel organizations Org1MSP and Org2MSP can read certificates');
  }
  validateId(certificateId) {
    if (typeof certificateId !== 'string' || certificateId !== certificateId.trim() || !ID_RE.test(certificateId)) fail('VALIDATION_ERROR', 'certificateId must match the allowed 1-100 character ID format');
  }
  validateCertificate(certificateId, studentId, studentName, degree, institution, issueDate, field = '', year = '', notes = '') {
    if (typeof certificateId !== 'string' || certificateId !== certificateId.trim() || !ID_RE.test(certificateId)) fail('VALIDATION_ERROR', 'certificateId must match the allowed 1-100 character ID format');
    const values = { studentId, studentName, degree, institution, field, notes };
    for (const [name, max] of Object.entries(LIMITS)) {
      const value = values[name];
      if (name === 'notes') { if (typeof value !== 'string' || value.length > max) fail('VALIDATION_ERROR', `${name} must not exceed ${max} characters`); continue; }
      if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail('VALIDATION_ERROR', `${name} is required and must not exceed ${max} characters`);
    }
    if (!validDate(issueDate)) fail('VALIDATION_ERROR', 'issueDate must be a real calendar date in YYYY-MM-DD format');
    if (typeof year !== 'string' || !/^\d{4}$/.test(year) || Number(year) < 1950 || Number(year) > 2100) fail('VALIDATION_ERROR', 'year must be a four-digit year between 1950 and 2100');
  }
  async IssueCertificate(ctx, certificateId, studentId, studentName, degree, institution, issueDate, field, year, notes) {
    this.checkUniversity(ctx);
    this.validateCertificate(certificateId, studentId, studentName, degree, institution, issueDate, field, year, notes);
    const today = txDate(ctx).slice(0, 10);
    if (issueDate > today) fail('VALIDATION_ERROR', 'issueDate cannot be in the future');
    const existing = await ctx.stub.getState(certificateId);
    if (existing?.length) fail('CERTIFICATE_ALREADY_EXISTS', `Certificate ${certificateId} already exists`);
    const studentHash = hashStudentId(studentId.trim());
    const certificate = {
      docType: 'certificate', certificateId: certificateId.trim(), studentIdHash: studentHash,
      studentName: studentName.trim(), degree: degree.trim(), field: field.trim(), institution: institution.trim(),
      issueDate, year, notes: notes.trim(), status: 'VALID', issuedBy: 'Org1MSP',
      transactionId: ctx.stub.getTxID(), issuedAt: txDate(ctx), revokedAt: null
    };
    await ctx.stub.putState(certificate.certificateId, Buffer.from(JSON.stringify(certificate)));
    const composite = ctx.stub.createCompositeKey('student~certificate', [studentHash, certificate.certificateId]);
    await ctx.stub.putState(composite, Buffer.from('\u0000'));
    ctx.stub.setEvent?.('CertificateIssued', Buffer.from(JSON.stringify({ certificateId: certificate.certificateId, transactionId: certificate.transactionId })));
    return JSON.stringify(certificate);
  }
  async ReadCertificate(ctx, certificateId) {
    this.checkReader(ctx); this.validateId(certificateId);
    const data = await ctx.stub.getState(certificateId);
    if (!data?.length) fail('CERTIFICATE_NOT_FOUND', `Certificate ${certificateId} does not exist`);
    return data.toString();
  }
  async VerifyCertificate(ctx, certificateId) {
    this.checkReader(ctx); this.validateId(certificateId);
    const data = await ctx.stub.getState(certificateId);
    if (!data?.length) return JSON.stringify({ exists: false, valid: false, status: 'NOT_FOUND', message: 'Certificate not found' });
    const certificate = JSON.parse(data.toString());
    return JSON.stringify({ exists: true, valid: certificate.status === 'VALID', status: certificate.status, certificate });
  }
  async RevokeCertificate(ctx, certificateId) {
    this.checkUniversity(ctx); this.validateId(certificateId);
    const data = await ctx.stub.getState(certificateId);
    if (!data?.length) fail('CERTIFICATE_NOT_FOUND', `Certificate ${certificateId} does not exist`);
    const certificate = JSON.parse(data.toString());
    if (certificate.status === 'REVOKED') fail('CERTIFICATE_ALREADY_REVOKED', 'Certificate is already revoked');
    certificate.status = 'REVOKED'; certificate.revokedBy = 'Org1MSP';
    certificate.revokedAt = txDate(ctx); certificate.revocationTransactionId = ctx.stub.getTxID();
    await ctx.stub.putState(certificateId, Buffer.from(JSON.stringify(certificate)));
    ctx.stub.setEvent?.('CertificateRevoked', Buffer.from(JSON.stringify({ certificateId, transactionId: certificate.revocationTransactionId })));
    return JSON.stringify(certificate);
  }
  async GetAllCertificates(ctx) {
    this.checkReader(ctx);
    const iterator = await ctx.stub.getStateByRange('', ''); const results = [];
    try {
      for (let result = await iterator.next(); !result.done; result = await iterator.next()) {
        const key = result.value?.key || '';
        if (key.startsWith('\u0000student~certificate\u0000')) continue;
        if (result.value?.value?.length) results.push(JSON.parse(result.value.value.toString()));
      }
    } finally { await iterator.close(); }
    return JSON.stringify(results);
  }
  async GetCertificatesByStudent(ctx, studentId) {
    this.checkReader(ctx);
    if (typeof studentId !== 'string' || !studentId.trim() || studentId.trim().length > LIMITS.studentId) fail('VALIDATION_ERROR', 'studentId is required and must not exceed 120 characters');
    const hash = hashStudentId(studentId.trim());
    const iterator = await ctx.stub.getStateByPartialCompositeKey('student~certificate', [hash]); const results = [];
    try {
      for (let result = await iterator.next(); !result.done; result = await iterator.next()) {
        const split = ctx.stub.splitCompositeKey(result.value.key);
        const cert = await ctx.stub.getState(split.attributes[1]);
        if (cert?.length) results.push(JSON.parse(cert.toString()));
      }
    } finally { await iterator.close(); }
    return JSON.stringify(results);
  }
  async Ping(ctx) { this.checkReader(ctx); return JSON.stringify({ ok: true, mspId: ctx.clientIdentity.getMSPID() }); }
}
module.exports = CertiChainContract;
