# CertiChain Backend API Reference

Base URL: `http://localhost:4000/api`. Responses use `{success,message,data}`; failures use `{success:false,message,error:{code}}`. JWT routes require `Authorization: Bearer <token>`.

| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/health` | Public | API liveness |
| GET | `/health/fabric` | Public | Readiness check per org (`up`/`down`) |
| POST | `/auth/login` | Public, rate limited | Returns JWT and user profile |
| GET | `/auth/me` | JWT | Current authenticated identity |
| POST | `/certificates` | Org1 | Issue certificate |
| GET | `/certificates` | Org1/Org2 | Legacy full array response |
| GET | `/certificates?page=1&limit=20&status=Valid&q=...` | Org1/Org2 | Filtered paginated list |
| GET | `/certificates/stats` | Org1/Org2 | Total, valid, revoked, issuedThisMonth, byDegree |
| GET | `/certificates/:id` | Org1/Org2 | Read certificate |
| GET | `/certificates/:id/verify` | Org1/Org2 | Validity and status |
| GET | `/certificates/student/:studentId` | Org1/Org2 | Student lookup (ledger stores digest only) |
| PATCH | `/certificates/:id/revoke` | Org1 | Revoke certificate |

Issue body fields: `studentId` (≤120), `studentName` (≤160), `degree` (≤160), `field` (≤160), `university` (≤180), `year` (1950–2100), `issueDate` (real YYYY-MM-DD, not future), `notes` (≤1000, optional), and optional `id` matching `^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$`.

Chaincode invocation order: `IssueCertificate(certificateId, studentId, studentName, degree, institution, issueDate, field, year, notes)`. `studentId` is SHA-256 hashed in chaincode; raw ID is echoed only in the immediate issue response and is not returned by later ledger reads.

Business error codes: `CERTIFICATE_ALREADY_EXISTS` 409, `CERTIFICATE_NOT_FOUND` 404, `CERTIFICATE_ALREADY_REVOKED` 409, `NOT_AUTHORIZED` 403, `VALIDATION_ERROR` 400. Network failures map to 503/504; other Gateway failures map to 502.
