# ONTORS Messenger API

Cloudflare Workers + D1 account/session API. No paid API or third-party authentication service is required.

## Included endpoints

- `GET /api/health`
- `POST /api/auth/register` — displayName, email, password
- `POST /api/auth/login` — email, password
- `GET /api/auth/me` — current signed-in user
- `POST /api/auth/logout`\n- `GET /api/conversations` — list conversations for the signed-in user\n- `POST /api/conversations` — create a direct or group conversation\n- `GET /api/conversations/:id/messages` — fetch the latest 100 messages\n- `POST /api/conversations/:id/messages` — send a text message (up to 5,000 characters)

Passwords are derived with PBKDF2-SHA-256 and a per-user random salt. Session tokens are random opaque values; only their SHA-256 hashes are stored in D1. The browser receives the token in an HttpOnly, Secure, SameSite=None cookie.

## Deploy

1. Install Wrangler if it is not already available: `npm i -g wrangler`.
2. From the repository root, run `npx wrangler login`.
3. Create the D1 database: `npx wrangler d1 create ontors-messenger`.
4. Copy the returned database ID into `backend/wrangler.toml`, replacing `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID`.
5. Apply both schemas in order: `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0001_init.sql` then `npx wrangler d1 execute ontors-messenger --remote --file=backend/migrations/0002_messaging.sql`.
6. Set `FRONTEND_ORIGIN` in `backend/wrangler.toml` to the exact deployed frontend origin. For local development keep `http://localhost:5173`.
7. Deploy from the repository root: `npx wrangler deploy --config backend/wrangler.toml`.

The Worker and D1 have no usage charge within the applicable Cloudflare free quotas; limits and pricing can change. This API is not yet wired to the React interface. Do not publish the app as production-ready until frontend auth, abuse/rate limiting, email verification, and account recovery are implemented.
