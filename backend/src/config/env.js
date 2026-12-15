'use strict';
const path = require('node:path');
const dotenv = require('dotenv');
// Always load backend/.env and resolve relative identity paths from backend/,
// independent of the directory the server is started from.
const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(BACKEND_ROOT, '.env'), quiet: true });

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  if (name === 'JWT_SECRET' && value.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters');
  return value;
}
function optionalPath(name) {
  const value = process.env[name];
  return value ? path.resolve(BACKEND_ROOT, value) : '';
}
function getConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number(process.env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer between 1 and 65535');
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  if (frontendUrl.split(',').some(origin => !/^https?:\/\//.test(origin.trim()))) throw new Error('FRONTEND_URL must contain comma-separated http(s) origins');
  return {
    port,
    nodeEnv,
    frontendUrl,
    jwtSecret: required('JWT_SECRET'),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
    demoUsers: [
      { username: required('DEMO_ORG1_USERNAME'), password: required('DEMO_ORG1_PASSWORD'), organization: 'Org1', mspId: process.env.ORG1_MSP_ID || 'Org1MSP', role: 'university_admin' },
      { username: required('DEMO_ORG2_USERNAME'), password: required('DEMO_ORG2_PASSWORD'), organization: 'Org2', mspId: process.env.ORG2_MSP_ID || 'Org2MSP', role: 'employer' }
    ],
    fabric: {
      channel: process.env.FABRIC_CHANNEL || 'mychannel',
      chaincode: process.env.FABRIC_CHAINCODE || 'certichain',
      connectTimeoutMs: Number(process.env.FABRIC_CONNECT_TIMEOUT_MS || 10000),
      organizations: {
        Org1: {
          mspId: process.env.ORG1_MSP_ID || 'Org1MSP',
          certPath: optionalPath('ORG1_CERT_PATH'),
          keyPath: optionalPath('ORG1_KEY_PATH'),
          tlsCertPath: optionalPath('ORG1_TLS_CERT_PATH'),
          peerEndpoint: process.env.ORG1_PEER_ENDPOINT || 'localhost:7051',
          peerHostAlias: process.env.ORG1_PEER_HOST_ALIAS || 'peer0.org1.example.com'
        },
        Org2: {
          mspId: process.env.ORG2_MSP_ID || 'Org2MSP',
          certPath: optionalPath('ORG2_CERT_PATH'),
          keyPath: optionalPath('ORG2_KEY_PATH'),
          tlsCertPath: optionalPath('ORG2_TLS_CERT_PATH'),
          peerEndpoint: process.env.ORG2_PEER_ENDPOINT || 'localhost:9051',
          peerHostAlias: process.env.ORG2_PEER_HOST_ALIAS || 'peer0.org2.example.com'
        }
      }
    }
  };
}
module.exports = { getConfig };
