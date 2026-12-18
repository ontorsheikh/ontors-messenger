# ONTORS Messenger API

Cloudflare Workers + D1 + Durable Objects. The React client uses this API for account sessions, conversations, group chats, message history, and live WebSocket delivery.

## Endpoints

- `GET /api/health`
- `POST /api/auth/register` — create an account (password: 6–128 characters)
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
- No paid AI or third-party authentication service is used.

## Deploy

Run these commands from the repository root in PowerShell or a terminal.

1. Sign in to Cloudflare: `npx wrangler login`.
2. Create the D1 database: `npx wrangler d1 create ontors-messenger`.
3. Copy the returned database ID into `backend/wrangler.toml`, replacing `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID`.
4. Apply the account/session schema:
   `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0001_init.sql`
5. Apply the messaging schema:
   `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0002_messaging.sql`
6. Set `FRONTEND_ORIGIN` in `backend/wrangler.toml` to the exact frontend origin. Local Vite development uses `http://localhost:5173`.
7. Deploy the Worker and its Durable Object migration:
   `npx wrangler deploy --config backend/wrangler.toml`
8. Set `VITE_API_BASE_URL` in the frontend environment to the deployed API URL, then rebuild and redeploy the frontend.

The Durable Object binding and its first SQLite-backed class migration are declared in `backend/wrangler.toml`; Wrangler applies the migration during deployment.

## Important production work still required

The code is connected to the API, but it is not live until the D1 database is created, both SQL migrations are applied, and the Worker is deployed. Before a public production launch, add request rate limits/abuse controls, email verification, account recovery, moderation/reporting, and a production-safe same-site cookie or proxy setup. Cloudflare free quotas are limited and may change; this project does not promise unlimited free usage.
