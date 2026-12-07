# CertiChain Frontend

A complete React/Vite frontend prototype for an academic certificate issuance and verification application.

## Requirements
- Node.js 18+ (Node.js 20+ recommended)
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (usually http://localhost:5173).

## Production build
```bash
npm run build
npm run preview
```

## Included features
- Dashboard with certificate counts and network overview
- Issue academic certificates with generated unique IDs
- Browse, search and filter certificate records
- Verify a certificate by ID
- Revoke a certificate (Org1 issuer context only)
- Switch between Org1 (University) and Org2 (Employer) demo contexts
- Certificate detail modal
- Export visible certificate records to CSV
- Sample records and reset-demo control
- Data persistence in browser localStorage

## Important: demo mode
This frontend is fully interactive using local browser data. It does **not** yet submit transactions to Hyperledger Fabric. The organization selector simulates the user context, and the network status cards are illustrative. To meet the project requirement for real Fabric interaction, connect these screens to a backend using Fabric Gateway and enforce organization identities and permissions on the backend/chaincode. Do not present local demo actions as blockchain transactions.

## Suggested API integration
The UI can be connected to a backend with endpoints such as:
- `POST /api/certificates` — issue a certificate
- `GET /api/certificates` — list certificates
- `GET /api/certificates/:id` — read a certificate
- `GET /api/certificates/:id/verify` — verify status
- `POST /api/certificates/:id/revoke` — revoke a certificate

Replace the local state handlers in `src/App.jsx` with API calls once the backend contract is agreed by the team.
