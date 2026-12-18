# ONTORS Messenger API

Cloudflare Workers + D1 + Durable Objects. The React client uses this API for account sessions, conversations, group chats, message history, and live WebSocket delivery.

## Endpoints

- `GET /api/health`
- `POST /api/auth/register` — create an account immediately (password: 6–128 characters)
- `POST /api/auth/password-salt` — retrieve an account's password salt for browser-side PBKDF2
- `POST /api/auth/verify-email` — verify the 6-digit code and create a session
- `POST /api/auth/resend-verification` — resend the verification code
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/users/search?q=...` — search registered accounts
- `GET /api/conversations` — list the signed-in user's conversations
- `POST /api/conversations` — create a direct or group conversation
- `GET /api/conversations/:id/messages` — fetch the latest 100 messages
- `POST /api/conversations/:id/messages` — save a text message (1–5,000 characters)
- `GET /api/conversations/:id/live` — authenticated WebSocket for live message delivery

## Architecture and security

- D1 stores users, sessions, conversations, memberships, and messages.
- A Durable Object instance is assigned to each conversation and broadcasts newly stored messages to connected members.
- Membership is checked before message history or a WebSocket connection is granted.
- Passwords use PBKDF2-SHA-256 with a per-account random salt. Session tokens are random opaque values; only SHA-256 token hashes are stored in D1.
- The browser receives the session token in an HttpOnly, Secure cookie.
- Email verification uses the Resend email API. Mobile number is optional and stored uniquely; SMS verification is not enabled.
- Authentication attempts (successful, failed, and unverified) record Cloudflare's edge-provided `CF-Connecting-IP`, timestamp, account email/user ID when known, and a limited User-Agent string. Client-supplied forwarding headers are not trusted. Logs older than 90 days are pruned during subsequent authentication events. IP-derived location is approximate and is not collected separately; no GPS tracking is performed.

## Deploy

Run these commands from the repository root in PowerShell or a terminal.

1. Sign in to Cloudflare: `npx wrangler login`.
2. Create the D1 database: `npx wrangler d1 create ontors-messenger`.
3. Copy the returned database ID into `backend/wrangler.toml`, replacing `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID`.
4. Apply the account/session schema:
   `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0001_init.sql`
5. Apply the messaging schema:
   `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0002_messaging.sql`
6. Apply migration 0003 (group roles): `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0003_group_roles.sql`
7. Apply migration 0004: `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0004_email_verification_phone.sql`
8. Apply migration 0005 (login IP/security history): `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0005_auth_login_logs.sql`
9. Configure email: `npx wrangler secret put RESEND_API_KEY --config backend/wrangler.toml` (enter the key only in the terminal), and set the sender using `npx wrangler secret put EMAIL_FROM --config backend/wrangler.toml` (for example `ONTORS Messenger <no-reply@your-verified-domain>`; the domain must be verified in Resend). Never paste the API key into chat or commit it.
10. Set `FRONTEND_ORIGIN` in `backend/wrangler.toml` to the exact frontend origin. Local Vite development uses `http://localhost:5173`.
11. Deploy the Worker and its Durable Object migration:
   `npx wrangler deploy --config backend/wrangler.toml`
12. Set `VITE_API_BASE_URL` in the frontend environment to the deployed API URL, then rebuild and redeploy the frontend.

The Durable Object binding and its first SQLite-backed class migration are declared in `backend/wrangler.toml`; Wrangler applies the migration during deployment.

## Important production work still required

The code is connected to the API, but it is not live until the D1 database is created, both SQL migrations are applied, and the Worker is deployed. Before a public production launch, add request rate limits/abuse controls, account recovery, moderation/reporting, optional SMS verification, and a production-safe same-site cookie or proxy setup. Migration 0004 marks existing accounts verified; new accounts must verify their email. Cloudflare free quotas are limited and may change; this project does not promise unlimited free usage.
