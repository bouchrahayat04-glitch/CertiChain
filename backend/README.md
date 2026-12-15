# CertiChain backend

Express 5 API with JWT authentication. It connects to the Fabric peers through `@hyperledger/fabric-gateway`. Requires Node.js 18 or later; Node 20 or 22 is recommended.

## Setup

1. Start the Fabric network and deploy the chaincode, as described in `../README.md`.
2. Generate `backend/.env` with `../scripts/generate-backend-env.sh`.
3. Run `npm ci`, then `npm start`.
4. Check `GET /api/health` and `GET /api/health/fabric`.

The demo accounts and their passwords are in `.env`. Do not commit that file.

## Tests

- Unit tests: `npm test`
- Live integration test (needs the running network, the deployed chaincode and `.env`): `RUN_FABRIC_INTEGRATION=1 npm run test:integration`

See also `API_REFERENCE.md`, `DEPLOYMENT.md`, `../docs/SECURITY.md` and `../docs/TEST_REPORT.md`.
