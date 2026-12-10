'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const grpc = require('@grpc/grpc-js');
const { connect, signers, hash } = require('@hyperledger/fabric-gateway');
const ApiError = require('../utils/ApiError');

class FabricService {
  constructor(config) {
    this.config = config;
    this.connections = new Map();
  }

  async _connect(organization) {
    const cfg = this.config.organizations[organization];
    if (!cfg) throw new ApiError(403, 'Unsupported organization', 'UNSUPPORTED_ORGANIZATION');
    const missing = ['certPath', 'keyPath', 'tlsCertPath'].filter(key => !cfg[key]);
    if (missing.length) {
      throw new ApiError(503, `Fabric ${organization} identity is not configured`, 'FABRIC_NOT_CONFIGURED');
    }

    let client;
    try {
      const [cert, keyNames, tls] = await Promise.all([
        fs.readFile(cfg.certPath),
        fs.readdir(cfg.keyPath),
        fs.readFile(cfg.tlsCertPath)
      ]);
      const privateKeyName = keyNames.find(name => name.endsWith('_sk') || name.endsWith('.pem'));
      if (!privateKeyName) throw new Error('No private key file found in configured key directory');
      const privateKey = await fs.readFile(path.join(cfg.keyPath, privateKeyName));

      client = new grpc.Client(cfg.peerEndpoint, grpc.credentials.createSsl(tls), {
        'grpc.ssl_target_name_override': cfg.peerHostAlias,
        'grpc.default_authority': cfg.peerHostAlias
      });
      const gateway = connect({
        client,
        identity: { mspId: cfg.mspId, credentials: cert },
        signer: signers.newPrivateKeySigner(crypto.createPrivateKey(privateKey)),
        hash: hash.sha256
      });
      const network = gateway.getNetwork(this.config.channel);
      return { gateway, client, contract: network.getContract(this.config.chaincode) };
    } catch (err) {
      client?.close();
      console.error('[fabric-connect-error]', { organization, message: err.message });
      throw new ApiError(503, `Fabric ${organization} connection is unavailable`, 'FABRIC_CONNECTION_FAILED');
    }
  }

  async contractFor(organization) {
    if (!this.connections.has(organization)) this.connections.set(organization, this._connect(organization));
    let timer;
    try {
      const timeoutMs = Number(this.config.connectTimeoutMs || 10000);
      const pending = this.connections.get(organization);
      const connection = await Promise.race([pending, new Promise((_, reject) => { timer = setTimeout(() => reject(new ApiError(504, 'Fabric connection timed out', 'FABRIC_TIMEOUT')), timeoutMs); })]);
      return connection.contract;
    } catch (err) {
      const pending = this.connections.get(organization);
      this.connections.delete(organization);
      if (pending) pending.then(connection => { connection.gateway.close(); connection.client.close(); }).catch(() => {});
      throw err;
    } finally { clearTimeout(timer); }
  }

  async _invalidate(organization) {
    const pending = this.connections.get(organization); this.connections.delete(organization);
    if (pending) pending.then(connection => { connection.gateway.close(); connection.client.close(); }).catch(() => {});
  }

  async _withTimeout(promise, organization) {
    const timeoutMs = Number(this.config.connectTimeoutMs || 10000); let timer;
    try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new ApiError(504, 'Fabric request timed out', 'FABRIC_TIMEOUT')), timeoutMs); })]); }
    finally { clearTimeout(timer); }
  }

  _mapTransactionError(err) {
    const message = [err?.message, ...(Array.isArray(err?.details) ? err.details.map(d => typeof d === 'string' ? d : d.message || '') : []), err?.details].filter(Boolean).join(' ');
    const mappings = [
      [/CERTIFICATE_ALREADY_EXISTS|already exists/i, 409, 'CERTIFICATE_ALREADY_EXISTS', 'A certificate with this ID already exists'],
      [/CERTIFICATE_NOT_FOUND|does not exist|not found/i, 404, 'CERTIFICATE_NOT_FOUND', 'Certificate was not found'],
      [/CERTIFICATE_ALREADY_REVOKED|already revoked/i, 409, 'CERTIFICATE_ALREADY_REVOKED', 'Certificate is already revoked'],
      [/NOT_AUTHORIZED|Access denied|only the University/i, 403, 'NOT_AUTHORIZED', 'This organization is not authorized for this operation'],
      [/VALIDATION_ERROR|required|must be a real calendar date/i, 400, 'VALIDATION_ERROR', 'Certificate data failed validation']
    ];
    for (const [pattern, status, code, friendly] of mappings) if (pattern.test(message)) return new ApiError(status, friendly, code);
    if (/DEADLINE_EXCEEDED|deadline exceeded/i.test(message)) return new ApiError(504, 'Fabric request timed out', 'FABRIC_TIMEOUT');
    if (/UNAVAILABLE|connection refused|failed to connect/i.test(message)) return new ApiError(503, 'Fabric peer is unavailable', 'FABRIC_UNAVAILABLE');
    return new ApiError(502, 'Fabric could not complete the requested transaction', 'FABRIC_TRANSACTION_FAILED');
  }

  async submit(org, transaction, ...args) {
    const contract = await this.contractFor(org);
    try {
      const pending = contract.submitTransaction(transaction, ...args.map(value => String(value)));
      const result = await (this._withTimeout ? this._withTimeout(pending, org) : pending);
      if (!result || result.length === 0) return null;
      return JSON.parse(Buffer.from(result).toString('utf8'));
    } catch (err) {
      console.error('[fabric-submit-error]', { organization: org, transaction, message: err.message });
      if (/UNAVAILABLE|connection refused|DEADLINE_EXCEEDED/i.test(err.message || '') || err.code === 'FABRIC_TIMEOUT') await this._invalidate(org);
      throw err instanceof ApiError ? err : FabricService.prototype._mapTransactionError.call(this, err);
    }
  }

  async evaluate(org, transaction, ...args) {
    const contract = await this.contractFor(org);
    try {
      const pending = contract.evaluateTransaction(transaction, ...args.map(value => String(value)));
      const result = await (this._withTimeout ? this._withTimeout(pending, org) : pending);
      if (!result || result.length === 0) return null;
      return JSON.parse(Buffer.from(result).toString('utf8'));
    } catch (err) {
      const message = err.message || '';
      if (err instanceof ApiError && err.code === 'FABRIC_TIMEOUT') { await this._invalidate(org); throw err; }
      if (/UNAVAILABLE|connection refused|DEADLINE_EXCEEDED/i.test(message)) await this._invalidate(org);
      console.error('[fabric-query-error]', { organization: org, transaction, message });
      if (/CERTIFICATE_NOT_FOUND|does not exist|not found|certificate.*missing/i.test(message)) {
        throw new ApiError(404, 'Certificate was not found', 'CERTIFICATE_NOT_FOUND');
      }
      if (/NOT_AUTHORIZED|Access denied/i.test(message)) throw new ApiError(403, 'This organization is not authorized for this operation', 'NOT_AUTHORIZED');
      if (/DEADLINE_EXCEEDED|deadline exceeded/i.test(message)) throw new ApiError(504, 'Fabric request timed out', 'FABRIC_TIMEOUT');
      if (/UNAVAILABLE|connection refused|failed to connect/i.test(message)) throw new ApiError(503, 'Fabric peer is unavailable', 'FABRIC_UNAVAILABLE');
      throw new ApiError(502, 'Fabric could not complete the requested query', 'FABRIC_QUERY_FAILED');
    }
  }

  async close() {
    const entries = await Promise.allSettled([...this.connections.values()]);
    for (const entry of entries) {
      if (entry.status === 'fulfilled') {
        entry.value.gateway.close();
        entry.value.client.close();
      }
    }
    this.connections.clear();
  }
}
module.exports = FabricService;
