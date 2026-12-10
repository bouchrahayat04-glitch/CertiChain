# CertiChain frontend

React 18 + Vite UI connected to the Express REST API. Run `npm ci`, set `VITE_API_URL` in `.env.local` if the backend is not at `http://localhost:4000/api`, then run `npm run dev`.

Authentication uses an in-memory JWT held by the React auth context. Refreshing the page requires signing in again; no token or certificate data is persisted in localStorage. The authenticated user's organization controls which actions are shown. Org1 can issue/revoke; Org2 can read/verify.

Certificate list reads `GET /api/certificates?limit=100`, student lookup uses `GET /api/certificates/student/:studentId`, verification uses `GET /api/certificates/:id/verify`, and revocation uses `PATCH /api/certificates/:id/revoke` (not POST). CSV export escapes fields and neutralizes formula-leading values.
