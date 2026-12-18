const SESSION_COOKIE = "ontors_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const PASSWORD_ITERATIONS = 310000;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function corsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "vary": "Origin",
  };
}

function allowedOrigins(env) {
  return (env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",").map((value) => value.trim()).filter(Boolean);
}

function randomId() {
  return crypto.randomUUID();
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toBase64(digest);
}

async function derivePassword(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PASSWORD_ITERATIONS, hash: "SHA-256" },
    key, 256,
  );
  return toBase64(bits);
}

function cookieValue(request, name) {
  const cookies = request.headers.get("cookie") || "";
  const entry = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=${maxAge}`;
}

async function createSession(userId, env) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = toBase64(tokenBytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  await env.DB.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
  ).bind(randomId(), userId, tokenHash, expiresAt).run();
  return token;
}

async function currentUser(request, env) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT users.id, users.display_name, users.email
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > ? LIMIT 1`,
  ).bind(tokenHash, new Date().toISOString()).first();
  return row || null;
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > 8192) throw new Error("Request body is too large.");
  return JSON.parse(text || "{}");
}

function publicUser(row) {
  return { id: row.id, displayName: row.display_name, email: row.email };
}

async function handle(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/api/health") {
    return json({ ok: true, service: "ONTORS Messenger API" });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/register") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const displayName = String(body.displayName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (displayName.length < 2 || displayName.length > 60) return json({ error: "Name must be 2–60 characters." }, 400);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    if (password.length < 6 || password.length > 128) return json({ error: "Password must be at least 6 characters (maximum 128)." }, 400);

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordSalt = toBase64(salt);
    const passwordHash = await derivePassword(password, salt);
    const userId = randomId();
    try {
      await env.DB.prepare(
        "INSERT INTO users (id, display_name, email, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)",
      ).bind(userId, displayName, email, passwordHash, passwordSalt).run();
    } catch {
      return json({ error: "An account with this email may already exist." }, 409);
    }
    const token = await createSession(userId, env);
    return json({ user: { id: userId, displayName, email } }, 201, { "set-cookie": sessionCookie(token) });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/login") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || password.length < 6 || password.length > 128) return json({ error: "Enter your email and a password of at least 6 characters." }, 400);
    const row = await env.DB.prepare(
      "SELECT id, display_name, email, password_hash, password_salt FROM users WHERE email = ? LIMIT 1",
    ).bind(email).first();
    if (!row) return json({ error: "Email or password is incorrect." }, 401);
    const candidate = await derivePassword(password, fromBase64(row.password_salt));
    if (candidate !== row.password_hash) return json({ error: "Email or password is incorrect." }, 401);
    const token = await createSession(row.id, env);
    return json({ user: publicUser(row) }, 200, { "set-cookie": sessionCookie(token) });
  }

  if (request.method === "GET" && url.pathname === "/api/auth/me") {
    const user = await currentUser(request, env);
    return user ? json({ user: publicUser(user) }) : json({ user: null }, 401);
  }

  if (request.method === "POST" && url.pathname === "/api/auth/logout") {
    const token = cookieValue(request, SESSION_COOKIE);
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }

  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin");
    const origins = allowedOrigins(env);
    if (origin && !origins.includes(origin)) return json({ error: "Origin not allowed." }, 403);
    const cors = origin ? corsHeaders(origin) : {};
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!["GET", "POST"].includes(request.method)) return json({ error: "Method not allowed." }, 405, cors);
    try {
      const response = await handle(request, env);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      headers.set("x-content-type-options", "nosniff");
      headers.set("referrer-policy", "strict-origin-when-cross-origin");
      return new Response(response.body, { status: response.status, headers });
    } catch {
      return json({ error: "Something went wrong. Please try again." }, 500, cors);
    }
  },
};
