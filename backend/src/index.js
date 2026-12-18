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
    "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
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
    `SELECT users.id, users.display_name, users.email, users.phone, users.email_verified_at
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > ? LIMIT 1`,
  ).bind(tokenHash, new Date().toISOString()).first();
  return row || null;
}


async function requireMembership(env, conversationId, userId) {
  return env.DB.prepare(
    "SELECT 1 AS ok FROM conversation_members WHERE conversation_id = ? AND user_id = ? LIMIT 1",
  ).bind(conversationId, userId).first();
}

async function listConversations(userId, env) {
  return env.DB.prepare(
    `SELECT c.id, c.title, c.is_group, c.created_at,
       (SELECT u.display_name FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_name,
       (SELECT u.email FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_email,\n       (SELECT u.phone FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_phone,
       (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
       (SELECT m.created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
     FROM conversations c
     JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ?
     ORDER BY COALESCE(last_message_at, c.created_at) DESC LIMIT 100`,
  ).bind(userId, userId, userId, userId).all();
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > 8192) throw new Error("Request body is too large.");
  return JSON.parse(text || "{}");
}

async function logAuthEvent(request, env, eventType, userId = null, email = null) {
  try {
    // Cloudflare sets CF-Connecting-IP at its edge; do not trust client-supplied X-Forwarded-For.
    const ipAddress = request.headers.get("cf-connecting-ip") || null;
    const userAgent = (request.headers.get("user-agent") || "").slice(0, 512) || null;
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO auth_login_logs (id, user_id, email, event_type, ip_address, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).bind(randomId(), userId, email, eventType, ipAddress, userAgent, now),
      env.DB.prepare("DELETE FROM auth_login_logs WHERE created_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()),
    ]);
  } catch {
    // Security logging must never prevent a user from signing in or registering.
  }
}

function publicUser(row) {
  return { id: row.id, displayName: row.display_name, email: row.email, phone: row.phone || null, emailVerified: Boolean(row.email_verified_at) };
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
    const rawPhone = String(body.phone || "").trim().replace(/[\s()-]/g, "");
    const phone = rawPhone ? (rawPhone.startsWith("+") ? rawPhone : rawPhone.startsWith("01") ? "+88" + rawPhone : rawPhone) : null;
    const password = String(body.password || "");
    if (displayName.length < 2 || displayName.length > 60) return json({ error: "Name must be 2–60 characters." }, 400);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    if (phone && !/^\+8801[3-9]\d{8}$/.test(phone)) return json({ error: "Enter a valid Bangladesh mobile number, e.g. 01712345678." }, 400);
    if (password.length < 6 || password.length > 128) return json({ error: "Password must be at least 6 characters (maximum 128)." }, 400);
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return json({ error: "Email verification is not configured yet. Please try again later." }, 503);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordSalt = toBase64(salt);
    const passwordHash = await derivePassword(password, salt);
    const userId = randomId();
    try {
      await env.DB.prepare("INSERT INTO users (id, display_name, email, phone, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(userId, displayName, email, phone, passwordHash, passwordSalt).run();
    } catch { return json({ error: "An account with this email or mobile number may already exist." }, 409); }
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
    const codeHash = await sha256(userId + ":" + code);
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare("INSERT INTO email_verification_codes (user_id, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?)")
      .bind(userId, codeHash, expiresAt, now).run();
    try {
      const mail = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "authorization": "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({
          from: env.EMAIL_FROM, to: [email], subject: "Verify your ONTORS Messenger email",
          html: "<div style='font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;color:#172033'><h2>Verify your email</h2><p>Use this one-time code to finish creating your ONTORS Messenger account:</p><div style='font-size:32px;font-weight:700;letter-spacing:8px;padding:18px;background:#f1f4ff;border-radius:12px;text-align:center'>" + code + "</div><p>This code expires in 10 minutes. If you did not request this, ignore this email.</p></div>"
        })
      });
      if (!mail.ok) throw new Error("Email provider rejected message");
    } catch {
      await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
      return json({ error: "We could not send the verification email. Check the email address and try again." }, 502);
    }
    return json({ verificationRequired: true, email }, 201);
  }

  if (request.method === "POST" && url.pathname === "/api/auth/verify-email") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) return json({ error: "Enter your email and the 6-digit code." }, 400);
    const user = await env.DB.prepare("SELECT id, display_name, email, phone, email_verified_at FROM users WHERE email = ? LIMIT 1").bind(email).first();
    if (!user) return json({ error: "Invalid or expired verification code." }, 400);
    if (user.email_verified_at) return json({ error: "This email is already verified. Please sign in." }, 409);
    const record = await env.DB.prepare("SELECT code_hash, expires_at, attempts FROM email_verification_codes WHERE user_id = ?").bind(user.id).first();
    if (!record || record.attempts >= 5 || record.expires_at <= new Date().toISOString()) return json({ error: "The code expired. Request a new code." }, 400);
    const candidate = await sha256(user.id + ":" + code);
    if (candidate !== record.code_hash) {
      await env.DB.prepare("UPDATE email_verification_codes SET attempts = attempts + 1 WHERE user_id = ?").bind(user.id).run();
      return json({ error: "Incorrect verification code." }, 400);
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").bind(new Date().toISOString(), user.id),
      env.DB.prepare("DELETE FROM email_verification_codes WHERE user_id = ?").bind(user.id)
    ]);
    const token = await createSession(user.id, env);
    return json({ user: { id: user.id, displayName: user.display_name, email: user.email, phone: user.phone, emailVerified: true } }, 200, { "set-cookie": sessionCookie(token) });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/resend-verification") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    const user = await env.DB.prepare("SELECT id, email_verified_at FROM users WHERE email = ? LIMIT 1").bind(email).first();
    if (!user) return json({ sent: true });
    if (user.email_verified_at) return json({ error: "This email is already verified. Please sign in." }, 409);
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return json({ error: "Email verification is not configured yet." }, 503);
    const previous = await env.DB.prepare("SELECT created_at FROM email_verification_codes WHERE user_id = ?").bind(user.id).first();
    if (previous && Date.now() - Date.parse(previous.created_at) < 60000) return json({ error: "Please wait one minute before requesting another code." }, 429);
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare("INSERT OR REPLACE INTO email_verification_codes (user_id, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?)")
      .bind(user.id, await sha256(user.id + ":" + code), expiresAt, now).run();
    const mail = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { "authorization": "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [email], subject: "Your ONTORS Messenger verification code", html: "<div style='font-family:Arial,sans-serif;padding:28px;color:#172033'><h2>Your verification code</h2><p style='font-size:30px;font-weight:700;letter-spacing:8px'>" + code + "</p><p>Expires in 10 minutes.</p></div>" })
    });
    if (!mail.ok) return json({ error: "Could not send the email. Try again later." }, 502);
    return json({ sent: true });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/login") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || password.length < 6 || password.length > 128) return json({ error: "Enter your email and a password of at least 6 characters." }, 400);
    const row = await env.DB.prepare(
      "SELECT id, display_name, email, phone, email_verified_at, password_hash, password_salt FROM users WHERE email = ? LIMIT 1",
    ).bind(email).first();
    if (!row) {
      await logAuthEvent(request, env, "login_failed", null, email);
      return json({ error: "Email or password is incorrect." }, 401);
    }
    if (!row.email_verified_at) {
      await logAuthEvent(request, env, "login_unverified", row.id, email);
      return json({ error: "Please verify your email before signing in." }, 403);
    }
    const candidate = await derivePassword(password, fromBase64(row.password_salt));
    if (candidate !== row.password_hash) {
      await logAuthEvent(request, env, "login_failed", row.id, email);
      return json({ error: "Email or password is incorrect." }, 401);
    }
    await logAuthEvent(request, env, "login_success", row.id, email);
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



  if (request.method === "GET" && url.pathname === "/api/users/search") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const query = String(url.searchParams.get("q") || "").trim().slice(0, 80);
    if (query.length < 2) return json({ users: [] });
    const pattern = "%" + query + "%";
    const result = await env.DB.prepare(
      "SELECT id, display_name, email, phone FROM users WHERE id != ? AND (display_name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY display_name LIMIT 10",
    ).bind(user.id, pattern, pattern, pattern).all();
    return json({ users: (result.results || []).map(publicUser) });
  }

  if (request.method === "GET" && url.pathname === "/api/conversations") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const result = await listConversations(user.id, env);
    return json({ conversations: result.results || [] });
  }

  if (request.method === "POST" && url.pathname === "/api/conversations") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const title = String(body.title || "").trim().slice(0, 80);
    const isGroup = Boolean(body.isGroup);
    const rawIds = Array.isArray(body.participantIds) ? body.participantIds : [];
    const participantIds = [...new Set([user.id, ...rawIds.map(String)])];
    if (participantIds.length < 2 || participantIds.length > 50) {
      return json({ error: "A conversation needs 2–50 participants." }, 400);
    }
    const placeholders = participantIds.map(() => "?").join(",");
    const found = await env.DB.prepare(
      `SELECT id FROM users WHERE id IN (${placeholders})`,
    ).bind(...participantIds).all();
    if ((found.results || []).length !== participantIds.length) return json({ error: "One or more users were not found." }, 404);
    if (!isGroup && participantIds.length !== 2) return json({ error: "Direct conversations must have exactly two participants." }, 400);
    const conversationId = randomId();
    const statements = [
      env.DB.prepare("INSERT INTO conversations (id, title, is_group, created_by) VALUES (?, ?, ?, ?)")
        .bind(conversationId, title || null, isGroup ? 1 : 0, user.id),
      ...participantIds.map((id) => env.DB.prepare(
        "INSERT INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, ?)",
      ).bind(conversationId, id, isGroup && id === user.id ? "admin" : "member")),
    ];
    await env.DB.batch(statements);
    return json({ conversation: { id: conversationId, title: title || null, isGroup, participantIds } }, 201);
  }


  const membersMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/members$/i);
  if (membersMatch && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = membersMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    const conversation = await env.DB.prepare("SELECT is_group FROM conversations WHERE id = ? LIMIT 1").bind(conversationId).first();
    if (!conversation?.is_group) return json({ error: "This is not a group conversation." }, 400);
    const result = await env.DB.prepare("SELECT u.id, u.display_name AS displayName, u.email, cm.joined_at AS joinedAt, cm.role FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = ? ORDER BY CASE WHEN cm.role = 'admin' THEN 0 ELSE 1 END, u.display_name COLLATE NOCASE").bind(conversationId).all();
    return json({ members: result.results || [] });
  }

  const groupSettingsMatch = url.pathname.match(new RegExp("^/api/conversations/([a-f0-9-]+)$", "i"));
  if (groupSettingsMatch && request.method === "PATCH") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = groupSettingsMatch[1];
    const group = await env.DB.prepare("SELECT is_group FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    const membership = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    if (membership?.role !== "admin") return json({ error: "Only group admins can change group settings." }, 403);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const title = String(body.title || "").trim();
    if (title.length < 2 || title.length > 80) return json({ error: "Group name must be 2–80 characters." }, 400);
    await env.DB.prepare("UPDATE conversations SET title = ? WHERE id = ? AND is_group = 1").bind(title, conversationId).run();
    return json({ ok: true, title });
  }

  const removeMemberMatch = url.pathname.match(new RegExp("^/api/conversations/([a-f0-9-]+)/members/([a-f0-9-]+)$", "i"));
  if (removeMemberMatch && request.method === "DELETE") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const [, conversationId, targetUserId] = removeMemberMatch;
    const group = await env.DB.prepare("SELECT is_group, created_by FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    const membership = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    if (membership?.role !== "admin") return json({ error: "Only group admins can remove members." }, 403);
    if (targetUserId === group.created_by) return json({ error: "The group creator cannot be removed." }, 400);
    if (!await requireMembership(env, conversationId, targetUserId)) return json({ error: "Member not found." }, 404);
    await env.DB.prepare("DELETE FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, targetUserId).run();
    return json({ ok: true, removedUserId: targetUserId });
  }
  const liveMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/live$/i);
  if (liveMatch && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = liveMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return json({ error: "WebSocket upgrade required." }, 426);
    const headers = new Headers(request.headers);
    headers.set("x-chat-user-id", user.id);
    return env.CHAT_ROOMS.get(conversationId).fetch(new Request("https://chat-room/live", { headers }));
  }

  const messagesMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/messages$/i);
  if (messagesMatch && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = messagesMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    const result = await env.DB.prepare(
      `SELECT m.id, m.sender_id, u.display_name AS sender_name, m.body, m.created_at
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = ? ORDER BY m.created_at DESC LIMIT 100`,
    ).bind(conversationId).all();
    return json({ messages: (result.results || []).reverse() });
  }

  if (messagesMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = messagesMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const messageBody = String(body.body || "").trim();
    if (!messageBody || messageBody.length > 5000) return json({ error: "Message must be 1–5000 characters." }, 400);
    const messageId = randomId();
    await env.DB.prepare(
      "INSERT INTO messages (id, conversation_id, sender_id, body) VALUES (?, ?, ?, ?)",
    ).bind(messageId, conversationId, user.id, messageBody).run();
    const created = await env.DB.prepare(
      "SELECT m.id, m.sender_id, u.display_name AS sender_name, m.body, m.created_at FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?",
    ).bind(messageId).first();
    try {
      await env.CHAT_ROOMS.get(conversationId).fetch("https://chat-room/broadcast", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "message", message: created }),
      });
    } catch { /* Message remains stored in D1 if live delivery is temporarily unavailable. */ }
    return json({ message: created }, 201);
  }

  return json({ error: "Not found." }, 404);
}


export class ChatRoom {
  constructor(ctx) { this.ctx = ctx; }
  broadcast(payload, except) {
    const encoded = JSON.stringify(payload);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === except) continue;
      try { socket.send(encoded); } catch { try { socket.close(1011, "Delivery failed"); } catch {} }
    }
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/broadcast" && request.method === "POST") { this.broadcast(await request.json()); return new Response("ok"); }
    if (url.pathname === "/live" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const userId = request.headers.get("x-chat-user-id");
      if (!userId) return new Response("Unauthorized", { status: 401 });
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment({ userId });
      this.broadcast({ type: "presence", userId, online: true });
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return new Response("Not found", { status: 404 });
  }
  webSocketMessage(socket, message) {
    if (message === "ping") { try { socket.send("pong"); } catch {} return; }
    if (typeof message !== "string" || message.length > 512) return;
    try {
      const payload = JSON.parse(message);
      if (payload.type !== "typing" || typeof payload.isTyping !== "boolean") return;
      const attachment = socket.deserializeAttachment();
      if (attachment?.userId) this.broadcast({ type: "typing", userId: attachment.userId, isTyping: payload.isTyping }, socket);
    } catch {}
  }
  webSocketClose(socket) {
    const attachment = socket.deserializeAttachment();
    if (attachment?.userId) this.broadcast({ type: "presence", userId: attachment.userId, online: false });
    try { socket.close(); } catch {}
  }
  webSocketError(socket) { try { socket.close(1011, "Socket error"); } catch {} }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin");
    const origins = allowedOrigins(env);
    if (origin && !origins.includes(origin)) return json({ error: "Origin not allowed." }, 403);
    const cors = origin ? corsHeaders(origin) : {};
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method)) return json({ error: "Method not allowed." }, 405, cors);
    try {
      const response = await handle(request, env);
      if (response.webSocket) return response;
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
