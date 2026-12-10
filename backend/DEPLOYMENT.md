# Backend deployment

## Configuration

The backend reads its settings from `backend/.env`. To create that file, run `scripts/generate-backend-env.sh` once the Fabric network is up. It writes:

- the JWT secret and the two demo accounts (`university.admin` for Org1, `employer.user` for Org2), with random passwords;
- the paths to each organization's admin certificate, private key and peer TLS certificate. The paths are relative to `backend/`, so the same file works whether the API runs in WSL2 or on Windows.

`.env` is ignored by Git. Never commit it, or any private key from the Fabric network.

## Run

```bash
cd backend
npm ci
npm start
```

- Liveness: `GET http://localhost:4000/api/health`
- Fabric connection to both peers: `GET http://localhost:4000/api/health/fabric`

## API rules

The endpoints are listed in `API_REFERENCE.md`. Org1 can issue and revoke certificates; Org2 can only read and verify. The organization comes from the user's JWT and from the Fabric identities configured on the server; the browser never chooses which organization it acts as.

`IssueCertificate` takes its arguments in this order: `certificateId, studentId, studentName, degree, institution, issueDate, field, year, notes`. The student ID is stored on the ledger only as a SHA-256 hash, so it is never returned by later reads.

## Tests

- Unit tests: `npm test`
- Live Fabric integration test: `RUN_FABRIC_INTEGRATION=1 npm run test:integration`
- End-to-end checks: `../scripts/peer-cli-tests.sh` and `../scripts/smoke-test.sh`

Results are in `../docs/TEST_REPORT.md`.
