'use strict';
const { randomUUID } = require('node:crypto');
const ApiError = require('../utils/ApiError');

const statusOut = status => status === 'VALID' ? 'Valid' : status === 'REVOKED' ? 'Revoked' : status;

function toFrontend(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ApiError(502, 'Fabric returned an invalid certificate response', 'INVALID_FABRIC_RESPONSE');
  }
  return {
    id: raw.certificateId,
    studentId: raw.studentId ?? null,
    studentName: raw.studentName,
    degree: raw.degree,
    field: raw.field ?? null,
    university: raw.institution,
    year: raw.year ?? (raw.issueDate ? raw.issueDate.slice(0, 4) : null),
    issuedAt: raw.issuedAt ?? null, revokedAt: raw.revokedAt ?? null,
    issueDate: raw.issueDate,
    status: statusOut(raw.status),
    issuedBy: raw.issuedBy === 'Org1MSP' ? 'Org1' : raw.issuedBy,
    txId: raw.transactionId,
    notes: raw.notes ?? null,
    ...(raw.revokedBy ? { revokedBy: raw.revokedBy } : {}),
    ...(raw.revocationTransactionId ? { revocationTxId: raw.revocationTransactionId } : {})
  };
}

class CertificateService {
  constructor(fabric) { this.fabric = fabric; }

  async issue(org, body) {
    const id = body.id || `CERT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const raw = await this.fabric.submit(
      org, 'IssueCertificate', id, body.studentId, body.studentName,
      body.degree, body.university, body.issueDate, body.field || '', body.year, body.notes || ''
    );
    if (!raw) throw new ApiError(502, 'Fabric returned no issued certificate', 'EMPTY_FABRIC_RESPONSE');
    const certificate = { ...toFrontend(raw), studentId: body.studentId };
    return { certificate };
  }

  async list(org, options = {}) {
    const values = await this.fabric.evaluate(org, 'GetAllCertificates');
    if (!Array.isArray(values)) throw new ApiError(502, 'Fabric returned an invalid certificate list', 'INVALID_FABRIC_RESPONSE');
    let rows = values.map(toFrontend);
    const rawQuery = String(options.q || '');
    const q = rawQuery.toLowerCase();
    if (q && rawQuery.length <= 120) {
      // The ledger stores only a digest; resolve an exact student-ID search through the indexed transaction.
      const byStudent = await this.fabric.evaluate(org, 'GetCertificatesByStudent', rawQuery);
      const matches = new Set((byStudent || []).map(raw => raw.certificateId));
      rows = rows.map(c => matches.has(c.id) ? { ...c, studentId: rawQuery } : c);
    }
    if (q) rows = rows.filter(c => [c.id,c.studentId,c.studentName,c.degree,c.field,c.university].some(v => String(v || '').toLowerCase().includes(q)));
    if (options.status) rows = rows.filter(c => c.status.toLowerCase() === String(options.status).toLowerCase());
    const requestedOptions = ['page','limit','status','q'].some(key => options[key] !== undefined);
    if (!requestedOptions) return rows; // Preserve the original unparameterized array response.
    const total = rows.length, limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const page = Math.max(1, Number(options.page) || 1);
    return { items: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  async stats(org) {
    const values = await this.fabric.evaluate(org, 'GetAllCertificates');
    if (!Array.isArray(values)) throw new ApiError(502, 'Fabric returned an invalid certificate list', 'INVALID_FABRIC_RESPONSE');
    const rows = values.map(toFrontend); const month = new Date().toISOString().slice(0, 7);
    const byDegree = {}; for (const c of rows) byDegree[c.degree] = (byDegree[c.degree] || 0) + 1;
    return { total: rows.length, valid: rows.filter(c => c.status === 'Valid').length, revoked: rows.filter(c => c.status === 'Revoked').length, issuedThisMonth: rows.filter(c => c.issuedAt?.startsWith(month)).length, byDegree };
  }

  async get(org, id) {
    const raw = await this.fabric.evaluate(org, 'ReadCertificate', id);
    if (!raw) throw new ApiError(404, 'Certificate was not found', 'CERTIFICATE_NOT_FOUND');
    return toFrontend(raw);
  }

  async verify(org, id) {
    const result = await this.fabric.evaluate(org, 'VerifyCertificate', id);
    if (!result || typeof result !== 'object') {
      throw new ApiError(502, 'Fabric returned an invalid verification response', 'INVALID_FABRIC_RESPONSE');
    }
    const certificate = result.certificate ? toFrontend(result.certificate) : null;
    return {
      exists: Boolean(result.exists),
      valid: Boolean(result.exists && result.valid && result.certificate?.status === 'VALID'),
      status: result.status === 'NOT_FOUND' ? 'NOT_FOUND' : (result.certificate ? statusOut(result.certificate.status) : null),
      certificate,
      message: result.message || (result.valid ? 'Certificate is valid' : 'Certificate is not valid')
    };
  }

  async revoke(org, id) {
    const raw = await this.fabric.submit(org, 'RevokeCertificate', id);
    if (!raw) throw new ApiError(502, 'Fabric returned no updated certificate', 'EMPTY_FABRIC_RESPONSE');
    return toFrontend(raw);
  }

  async byStudent(org, studentId) {
    const values = await this.fabric.evaluate(org, 'GetCertificatesByStudent', studentId);
    if (!Array.isArray(values)) throw new ApiError(502, 'Fabric returned an invalid student certificate list', 'INVALID_FABRIC_RESPONSE');
    return values.map(raw => ({ ...toFrontend(raw), studentId }));
  }
}

module.exports = { CertificateService, toFrontend };
