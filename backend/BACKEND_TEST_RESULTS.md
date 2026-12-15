# Backend test results

Run on 2026-12-10 with Node.js 22.

| Suite | Command | Result |
|---|---|---|
| Unit and route tests (Fabric mocked) | `npm test` | 33 passed, 1 skipped (the live test, which runs separately) |
| Live integration test (running network + deployed chaincode) | `RUN_FABRIC_INTEGRATION=1 npm run test:integration` | 1 passed |
| API smoke test | `../scripts/smoke-test.sh` | 11/11 checks passed |

The unit tests cover authentication and JWT checks, request validation, CORS, certificate routes and their permissions, the shape of Fabric responses, and how chaincode errors map to HTTP status codes (400, 401, 403, 404, 409, 502).

The live integration test starts the API, signs in as Org1, issues a certificate, verifies it, revokes it, and checks that its status becomes `Revoked`.
