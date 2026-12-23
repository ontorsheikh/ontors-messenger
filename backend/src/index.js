import * as WebPush from "@portable/web-push";

const SESSION_COOKIE = "ontors_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const PASSWORD_ITERATIONS = 310000;
const DUMMY_PASSWORD_SALT = "AAAAAAAAAAAAAAAAAAAAAA==";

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
    "access-control-allow-headers": "content-type, authorization",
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

function randomToken() {
  return toBase64(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function guestSession(request, env, conversationId) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return null;
  return env.DB.prepare("SELECT gs.id, gs.conversation_id, gs.display_name, gs.expires_at, gs.invite_id FROM guest_sessions gs JOIN guest_invites gi ON gi.id = gs.invite_id WHERE gs.token_hash = ? AND gs.conversation_id = ? AND gs.expires_at > ? AND gi.revoked_at IS NULL AND (gi.expires_at IS NULL OR gi.expires_at > ?) LIMIT 1").bind(await sha256(token), conversationId, new Date().toISOString(), new Date().toISOString()).first();
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function isBase64Bytes(value, length) {
  if (typeof value !== "string" || value.length !== Math.ceil(length / 3) * 4) return false;
  try {
    return fromBase64(value).length === length;
  } catch {
    return false;
  }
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
    `SELECT users.id, users.display_name, users.email, users.phone, users.email_verified_at, users.profile_photo_key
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

async function isConversationDeletedForUser(env, conversationId, userId) {
  const settings = await env.DB.prepare(
    "SELECT deleted_at FROM conversation_user_settings WHERE conversation_id = ? AND user_id = ? LIMIT 1",
  ).bind(conversationId, userId).first();
  return Boolean(settings?.deleted_at);
}

async function listConversations(userId, env) {
  // Older production databases may be missing the last_seen_at migration.
  // Keep chat loading available while the schema is being reconciled.
  const userColumns = await env.DB.prepare("PRAGMA table_info(users)").all();
  const hasLastSeenColumn = (userColumns.results || []).some((column) => column.name === "last_seen_at");
  const peerLastSeenSelect = hasLastSeenColumn
    ? "(SELECT u.last_seen_at FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_last_seen_at,"
    : "NULL AS peer_last_seen_at,";
  return env.DB.prepare(
    `SELECT c.id, c.title, c.is_group, c.profile_photo_key AS group_avatar_url, c.created_at, mine.role AS my_role,
       (SELECT u.display_name FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_name,
       (SELECT u.email FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_email,
       (SELECT u.profile_photo_key FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_avatar_url,
       (SELECT u.phone FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_phone,
       ${peerLastSeenSelect}
       (SELECT cm.user_id FROM conversation_members cm WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1) AS peer_id,
       CASE WHEN c.is_group = 0 THEN COALESCE((SELECT 1 FROM user_blocks ub WHERE ub.blocker_id = ? AND ub.blocked_id = (SELECT cm.user_id FROM conversation_members cm WHERE cm.conversation_id = c.id AND cm.user_id != ? LIMIT 1)), 0) ELSE 0 END AS is_blocked,
       (SELECT recent.body FROM (SELECT body, created_at FROM messages WHERE conversation_id = c.id UNION ALL SELECT body, created_at FROM guest_messages WHERE conversation_id = c.id) recent ORDER BY recent.created_at DESC LIMIT 1) AS last_message,
       (SELECT recent.created_at FROM (SELECT body, created_at FROM messages WHERE conversation_id = c.id UNION ALL SELECT body, created_at FROM guest_messages WHERE conversation_id = c.id) recent ORDER BY recent.created_at DESC LIMIT 1) AS last_message_at,
       COALESCE(NULLIF(settings.archived_at, '') IS NOT NULL, 0) AS is_archived,
       COALESCE(NULLIF(settings.restricted_at, '') IS NOT NULL, 0) AS is_restricted,
       COALESCE(settings.secret_enabled, 0) AS secret_enabled,
       (SELECT COUNT(*) FROM messages unread WHERE unread.conversation_id = c.id AND unread.sender_id != ? AND unread.seen_at IS NULL) AS unread_count
     FROM conversations c
     JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ?
     LEFT JOIN conversation_user_settings settings ON settings.conversation_id = c.id AND settings.user_id = ?
     WHERE COALESCE(settings.deleted_at, '') = ''
     ORDER BY COALESCE(last_message_at, c.created_at) DESC LIMIT 100`,
  ).bind(...(hasLastSeenColumn ? Array(11).fill(userId) : Array(10).fill(userId))).all();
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
    const cf = request.cf || {};
    const country = cf.country || null;
    const city = cf.city || null;
    const region = cf.region || cf.regionCode || null;

    const ua = userAgent || "";
    const deviceType = /tablet|ipad/i.test(ua)
      ? "Tablet"
      : /mobile|iphone|ipod|android/i.test(ua)
        ? "Mobile"
        : ua ? "Desktop" : null;

    let os = null;
    if (/Windows NT/i.test(ua)) os = "Windows";
    else if (/Android/i.test(ua)) os = "Android";
    else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
    else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
    else if (/Linux/i.test(ua)) os = "Linux";

    let browser = null;
    if (/Edg\//i.test(ua)) browser = "Edge";
    else if (/OPR\//i.test(ua)) browser = "Opera";
    else if (/Firefox\//i.test(ua)) browser = "Firefox";
    else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO auth_login_logs (id, user_id, email, event_type, ip_address, user_agent, country, city, region, device_type, os, browser, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(randomId(), userId, email, eventType, ipAddress, userAgent, country, city, region, deviceType, os, browser, now),
      env.DB.prepare("DELETE FROM auth_login_logs WHERE created_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()),
    ]);
  } catch {
    // Security logging must never prevent a user from signing in or registering.
  }
}

function publicUser(row) {
  const storedPhoto = row.profile_photo_key ? String(row.profile_photo_key).trim() : "";
  // Cloudinary URLs must be returned directly. Accept both HTTP and HTTPS (and
  // protocol-relative URLs from older records) instead of treating them as
  // storage keys and generating a /api/media URL that does not exist.
  const avatarUrl = !storedPhoto
    ? null
    : /^https?:\/\//i.test(storedPhoto)
      ? storedPhoto
      : storedPhoto.startsWith("//")
        ? `https:${storedPhoto}`
        : `/api/media/${encodeURIComponent(storedPhoto)}`;
  return { id: row.id, displayName: row.display_name, email: row.email, phone: row.phone || null, emailVerified: Boolean(row.email_verified_at), avatarUrl };
}

function cloudinaryConfigured(env) {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

async function uploadToCloudinary(env, file, folder, resourceType = "auto") {
  if (!cloudinaryConfigured(env)) throw new Error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signatureSource = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(signatureSource));
  const signature = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const form = new FormData();
  form.append("file", file, file.name || "upload");
  form.append("api_key", env.CLOUDINARY_API_KEY);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`, { method: "POST", body: form });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url) {
    console.error("[ONTORS Cloudinary] Upload failed", response.status, result.error?.message || "Unknown error");
    throw new Error("Media upload failed. Please try again.");
  }
  return { url: result.secure_url, publicId: result.public_id, resourceType: result.resource_type, format: result.format, bytes: result.bytes };
}

async function handleSupportRoutes(request, env, url) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Please sign in." }, 401);
  const adminEmail = String(env.SUPPORT_ADMIN_EMAIL || "skontorsheikh1613@gmail.com").trim().toLowerCase();
  const isAdmin = String(user.email || "").toLowerCase() === adminEmail;

  if (url.pathname === "/api/support" && request.method === "GET") {
    if (isAdmin) {
      const rows = await env.DB.prepare(`
        SELECT c.id, c.user_id, u.display_name, u.email, c.status, c.created_at, c.updated_at,
          (SELECT body FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
          (SELECT created_at FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
          (SELECT COUNT(*) FROM support_messages m WHERE m.conversation_id = c.id AND m.sender_role = 'user' AND m.read_at IS NULL) AS unread_count
        FROM support_conversations c JOIN users u ON u.id = c.user_id
        ORDER BY COALESCE(last_message_at, c.created_at) DESC
      `).all();
      return json({ isAdmin: true, conversations: rows.results || [] });
    }
    const conversation = await env.DB.prepare("SELECT id, user_id, status, created_at, updated_at FROM support_conversations WHERE user_id = ? LIMIT 1").bind(user.id).first();
    return json({ isAdmin: false, conversation: conversation || null });
  }

  if (url.pathname === "/api/support" && request.method === "POST") {
    if (isAdmin) return json({ error: "Admin accounts cannot open a customer support conversation." }, 403);
    const existing = await env.DB.prepare("SELECT id, user_id, status, created_at, updated_at FROM support_conversations WHERE user_id = ? LIMIT 1").bind(user.id).first();
    if (existing) return json({ conversation: existing });
    const id = randomId();
    await env.DB.prepare("INSERT OR IGNORE INTO support_conversations (id, user_id, status) VALUES (?, ?, 'open')").bind(id, user.id).run();
    const conversation = await env.DB.prepare("SELECT id, user_id, status, created_at, updated_at FROM support_conversations WHERE user_id = ? LIMIT 1").bind(user.id).first();
    return json({ conversation }, 201);
  }

  const messagesMatch = url.pathname.match(/^\/api\/support\/([a-f0-9-]+)\/messages$/i);
  if (messagesMatch && (request.method === "GET" || request.method === "POST")) {
    const conversationId = messagesMatch[1];
    const conversation = await env.DB.prepare("SELECT id, user_id FROM support_conversations WHERE id = ?").bind(conversationId).first();
    if (!conversation || (!isAdmin && conversation.user_id !== user.id)) return json({ error: "Support conversation not found." }, 404);
    if (request.method === "GET") {
      const readerRole = isAdmin ? "user" : "admin";
      await env.DB.prepare("UPDATE support_messages SET read_at = COALESCE(read_at, ?) WHERE conversation_id = ? AND sender_role = ?").bind(new Date().toISOString(), conversationId, readerRole).run();
      const result = await env.DB.prepare("SELECT id, sender_role, body, created_at, read_at FROM support_messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 200").bind(conversationId).all();
      return json({ messages: result.results || [] });
    }
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const message = String(body.body || "").trim();
    if (!message || message.length > 5000) return json({ error: "Message must be 1–5000 characters." }, 400);
    const messageId = randomId();
    const now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO support_messages (id, conversation_id, sender_id, sender_role, body) VALUES (?, ?, ?, ?, ?)").bind(messageId, conversationId, user.id, isAdmin ? "admin" : "user", message).run();
    await env.DB.prepare("UPDATE support_conversations SET updated_at = ?, status = CASE WHEN ? = 'user' THEN 'open' ELSE status END WHERE id = ?").bind(now, isAdmin ? "admin" : "user", conversationId).run();
    const created = await env.DB.prepare("SELECT id, sender_role, body, created_at, read_at FROM support_messages WHERE id = ?").bind(messageId).first();
    try {
      await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "support-message", conversationId, message: created }),
      });
    } catch { /* The message remains safely stored; clients also refresh as a fallback. */ }
    return json({ message: created }, 201);
  }

  const liveMatch = url.pathname.match(/^\/api\/support\/([a-f0-9-]+)\/live$/i);
  if (liveMatch && request.method === "GET" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
    const conversation = await env.DB.prepare("SELECT id, user_id FROM support_conversations WHERE id = ?").bind(liveMatch[1]).first();
    if (!conversation || (!isAdmin && conversation.user_id !== user.id)) return json({ error: "Support conversation not found." }, 404);
    return env.CHAT_ROOMS.getByName(liveMatch[1]).fetch("https://chat-room/live", {
      headers: { "Upgrade": "websocket", "x-chat-user-id": user.id, "x-chat-hide-presence": "1" },
    });
  }

  const statusMatch = url.pathname.match(/^\/api\/support\/([a-f0-9-]+)\/status$/i);
  if (statusMatch && request.method === "PATCH") {
    if (!isAdmin) return json({ error: "Admin access required." }, 403);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const status = String(body.status || "");
    if (!["open", "pending", "resolved"].includes(status)) return json({ error: "Invalid support status." }, 400);
    const result = await env.DB.prepare("UPDATE support_conversations SET status = ?, updated_at = ? WHERE id = ?").bind(status, new Date().toISOString(), statusMatch[1]).run();
    if (!result.meta?.changes) return json({ error: "Support conversation not found." }, 404);
    return json({ ok: true, status });
  }
  return null;
}


async function sendMessagePushes(env, conversationId, senderId, senderName, messageBody, messageId) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return;
  const conversation = await env.DB.prepare("SELECT is_group, member_add_policy FROM conversations WHERE id = ? LIMIT 1").bind(conversationId).first();
  if (!conversation) return;
  const recipients = await env.DB.prepare(
    "SELECT cm.user_id, ns.preferences_json FROM conversation_members cm LEFT JOIN conversation_user_settings cus ON cus.conversation_id = cm.conversation_id AND cus.user_id = cm.user_id LEFT JOIN notification_preferences ns ON ns.user_id = cm.user_id WHERE cm.conversation_id = ? AND cm.user_id != ? AND cus.deleted_at IS NULL",
  ).bind(conversationId, senderId).all();
  const group = Boolean(conversation.is_group);
  let body = String(messageBody || "").replace(/\\s+/g, " ").trim().slice(0, 140) || "You received a new message.";
  let notificationTitle = group ? senderName + " · Group message" : senderName;
  // Call summaries are stored as internal JSON messages; never expose that
  // implementation payload in push notifications.
  if (body.startsWith("ONTORS_CALL:")) {
    try {
      const call = JSON.parse(body.slice("ONTORS_CALL:".length));
      const mode = call.mode === "video" ? "Video call" : "Audio call";
      const labels = { completed: "Call ended", declined: "Call declined", missed: "Missed call", cancelled: "Call cancelled" };
      const status = labels[call.status] || "Call update";
      const seconds = Math.max(0, Number(call.duration) || 0);
      const duration = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      body = call.status === "completed" && seconds > 0
        ? "📞 " + mode + " · " + status + " · " + duration
        : "📞 " + mode + " · " + status;
      notificationTitle = group ? senderName + " · Group call" : senderName + " · Call update";
    } catch {
      body = "📞 Call update";
      notificationTitle = group ? senderName + " · Group call" : senderName + " · Call update";
    }
  }
  for (const recipient of recipients.results || []) {
    let preferences = {};
    try { preferences = recipient.preferences_json ? JSON.parse(recipient.preferences_json) : {}; } catch {}
    if (preferences.enabled === false || preferences.desktop === false ||
      (group && preferences.groupMessages === false) || (!group && preferences.privateMessages === false)) continue;
    const subscriptions = await env.DB.prepare(
      "SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?",
    ).bind(recipient.user_id).all();
    const payload = JSON.stringify({
      title: notificationTitle,
      body,
      icon: "/ontors-messenger-logo.png",
      badge: "/ontors-messenger-logo.png",
      tag: "ontors-message-" + conversationId,
      data: { conversationId, messageId, url: "/?conversation=" + encodeURIComponent(conversationId) },
      silent: preferences.sound === false || (group ? preferences.groupMessageSound === false : preferences.privateMessageSound === false),
      timestamp: Date.now(),
    });
    await Promise.allSettled((subscriptions.results || []).map(async (row) => {
      const subscription = { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } };
      try {
        const result = await WebPush.send({
          subscription, payload,
          vapid: { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
          ttl: 3600, urgency: "high",
        });
        if (result.kind === "gone") await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(row.endpoint).run();
      } catch (error) {
        if (error?.status === 404 || error?.status === 410) {
          await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(row.endpoint).run();
        } else {
          console.warn("[ONTORS push] delivery failed:", error?.status || error?.message || "unknown error");
        }
      }
    }));
  }
}

const AUTH_RATE_LIMITS = {
  "/api/auth/login": { limit: 20, windowMs: 15 * 60 * 1000 },
  "/api/auth/register": { limit: 20, windowMs: 60 * 60 * 1000 },
  "/api/auth/password-salt": { limit: 30, windowMs: 15 * 60 * 1000 },
  "/api/auth/password-reset/request": { limit: 5, windowMs: 60 * 60 * 1000 },
  "/api/auth/password-reset/confirm": { limit: 15, windowMs: 60 * 60 * 1000 },
  "/api/auth/verify-email": { limit: 15, windowMs: 15 * 60 * 1000 },
  "/api/auth/resend-verification": { limit: 5, windowMs: 60 * 60 * 1000 },
};

async function enforceAuthRateLimit(request, env) {
  const policy = AUTH_RATE_LIMITS[new URL(request.url).pathname];
  if (!policy || request.method !== "POST") return null;
  // Cloudflare supplies this header at the edge; never trust X-Forwarded-For.
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const rateKey = await sha256("auth-rate-v1:" + new URL(request.url).pathname + ":" + ip);
  const now = Date.now();
  const windowStart = now - policy.windowMs;
  const row = await env.DB.prepare(
    "INSERT INTO security_rate_limits (rate_key, request_count, window_started_at) VALUES (?, 1, ?) ON CONFLICT(rate_key) DO UPDATE SET request_count = CASE WHEN security_rate_limits.window_started_at <= ? THEN 1 ELSE security_rate_limits.request_count + 1 END, window_started_at = CASE WHEN security_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE security_rate_limits.window_started_at END RETURNING request_count, window_started_at",
  ).bind(rateKey, now, windowStart, windowStart).first();
  if ((row?.request_count || 0) <= policy.limit) return null;
  const retryAfter = Math.max(1, Math.ceil((Number(row.window_started_at) + policy.windowMs - now) / 1000));
  return json({ error: "Too many attempts. Please wait and try again." }, 429, { "retry-after": String(retryAfter) });
}

async function handle(request, env, ctx) {
  const url = new URL(request.url);

  // Notification preferences are stored per account so choices survive sign-in
  // on another browser or device. Actual Web Push delivery is wired separately.
  if (url.pathname === "/api/notifications/preferences" && (request.method === "GET" || request.method === "PATCH")) {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const defaults = { enabled: true, privateMessages: true, groupMessages: true, calls: true, sound: true, desktop: true, privateMessageSound: true, groupMessageSound: true, privateSoundStyle: 'chime', groupSoundStyle: 'sparkle' };
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT preferences_json FROM notification_preferences WHERE user_id = ? LIMIT 1").bind(user.id).first();
      let saved = {};
      try { saved = row?.preferences_json ? JSON.parse(row.preferences_json) : {}; } catch {}
      return json({ preferences: { ...defaults, ...saved } });
    }
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const supplied = body.preferences;
    if (!supplied || typeof supplied !== "object" || Array.isArray(supplied)) return json({ error: "Invalid notification preferences." }, 400);
    const preferences = { ...defaults };
    for (const key of Object.keys(defaults)) {
      if (Object.hasOwn(supplied, key)) {
        if (typeof defaults[key] === "boolean" && typeof supplied[key] !== "boolean") return json({ error: "Notification preferences must be boolean values." }, 400);
        if (typeof defaults[key] === "string" && !["chime", "pop", "soft", "sparkle"].includes(supplied[key])) return json({ error: "Unsupported notification sound." }, 400);
        preferences[key] = supplied[key];
      }
    }
    await env.DB.prepare(
      "INSERT INTO notification_preferences (user_id, preferences_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET preferences_json = excluded.preferences_json, updated_at = excluded.updated_at",
    ).bind(user.id, JSON.stringify(preferences), new Date().toISOString()).run();
    return json({ ok: true, preferences });
  }
  // Web Push registration is tied to the authenticated account and browser endpoint.
  if (url.pathname === "/api/notifications/push-public-key" && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    if (!env.VAPID_PUBLIC_KEY) return json({ error: "Push notifications are not configured yet." }, 503);
    return json({ publicKey: env.VAPID_PUBLIC_KEY });
  }
  if (url.pathname === "/api/notifications/subscriptions" && (request.method === "POST" || request.method === "DELETE")) {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const endpoint = String(body.endpoint || "").trim();
    let endpointUrl;
    try { endpointUrl = new URL(endpoint); } catch { return json({ error: "Invalid push endpoint." }, 400); }
    const host = endpointUrl.hostname.toLowerCase();
    const trustedPushHost = host === "fcm.googleapis.com" || host === "android.googleapis.com" ||
      host === "web.push.apple.com" || host === "push.services.mozilla.com" ||
      host.endsWith(".push.services.mozilla.com") || host.endsWith(".notify.windows.com");
    if (endpointUrl.protocol !== "https:" || endpointUrl.username || endpointUrl.password || !trustedPushHost) {
      return json({ error: "Unsupported push service endpoint." }, 400);
    }
    if (request.method === "DELETE") {
      await env.DB.prepare("DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?").bind(user.id, endpoint).run();
      return json({ ok: true });
    }
    const keys = body.keys || {};
    const p256dh = String(keys.p256dh || "");
    const auth = String(keys.auth || "");
    if (endpoint.length > 2048 || !/^[A-Za-z0-9_-]{80,120}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(auth)) {
      return json({ error: "Invalid push subscription keys." }, 400);
    }
    await env.DB.prepare(
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = excluded.updated_at",
    ).bind(randomId(), user.id, endpoint, p256dh, auth, new Date().toISOString()).run();
    return json({ ok: true }, 201);
  }
  if (request.method === "GET" && url.pathname === "/api/call/ice-servers") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const fallbackIceServers = [
      { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.cloudflare.com:443"] },
      { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
    ];
    if (!env.TURNIX_API_TOKEN) return json({ iceServers: fallbackIceServers, turnAvailable: false, fallback: true });
    try {
      const response = await fetch("https://turnix.io/api/v1/credentials/ice", {
        method: "POST",
        headers: {
          "authorization": `Bearer ${env.TURNIX_API_TOKEN}`,
          "content-type": "application/json",
          ...(request.headers.get("cf-connecting-ip") ? { "x-turn-client-ip": request.headers.get("cf-connecting-ip") } : {}),
        },
        body: JSON.stringify({ ttl: 3600 }),
      });
      if (!response.ok) {
        console.warn("[ONTORS call] TURN credentials unavailable:", response.status);
        return json({ iceServers: fallbackIceServers, turnAvailable: false, fallback: true });
      }
      const data = await response.json();
      const turnServers = Array.isArray(data.iceServers) ? data.iceServers : [];
      const iceServers = [...turnServers, ...fallbackIceServers].filter((server, index, list) =>
        server && server.urls && list.findIndex(item => JSON.stringify(item.urls) === JSON.stringify(server.urls)) === index
      );
      const hasTurn = iceServers.some(server => (Array.isArray(server.urls) ? server.urls : [server.urls]).some(value => String(value).startsWith("turn")));
      return json({ iceServers: hasTurn ? iceServers : fallbackIceServers, turnAvailable: hasTurn, expiresAt: data.expiresAt || null, fallback: !hasTurn });
    } catch (error) {
      console.warn("[ONTORS call] TURN credential request failed:", error?.message || "unknown error");
      return json({ iceServers: fallbackIceServers, turnAvailable: false, fallback: true });
    }
  }
  if (url.pathname === "/api/presence/live" && request.method === "GET" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    return env.PRESENCE_ROOM.getByName("all-users").fetch("https://presence-room/live", {
      headers: { "Upgrade": "websocket", "x-presence-user-id": user.id },
    });
  }
  if (url.pathname.startsWith("/api/support")) {
    const supportResponse = await handleSupportRoutes(request, env, url);
    if (supportResponse) return supportResponse;
  }


  if (request.method === "POST" && url.pathname === "/api/profile/photo") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json({ error: "Choose an image first." }, 400);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)
      return json({ error: "Use JPG, PNG or WebP up to 5 MB." }, 400);
    const uploaded = await uploadToCloudinary(env, file, `ontors-messenger/profiles/${user.id}`, "image");
    await env.DB.prepare("UPDATE users SET profile_photo_key = ? WHERE id = ?").bind(uploaded.url, user.id).run();
    return json({ avatarUrl: uploaded.url });
  }

  const chatMediaMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/media$/i);
  if (chatMediaMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = chatMediaMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json({ error: "Choose a file first." }, 400);
    const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const videoTypes = ["video/mp4", "video/webm", "video/quicktime"];
    // MediaRecorder commonly reports codec parameters, e.g. audio/webm;codecs=opus.
    // Normalize the MIME type before checking the supported audio formats.
    const normalizedType = String(file.type || "").toLowerCase().split(";")[0].trim();
    const audioTypes = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/aac"];
    const kind = imageTypes.includes(normalizedType) ? "image" : videoTypes.includes(normalizedType) ? "video" : audioTypes.includes(normalizedType) ? "audio" : "";
    const maxBytes = kind === "video" ? 25 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!kind || file.size > maxBytes) return json({ error: "Supported: images/audio up to 10 MB and videos up to 25 MB." }, 400);
    const uploaded = await uploadToCloudinary(env, file, `ontors-messenger/chats/${conversationId}`, "auto");
    return json({ media: { kind, url: uploaded.url, name: String(file.name || "Media").slice(0, 120), size: uploaded.bytes, mimeType: file.type } }, 201);
  }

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
    const passwordHashInput = String(body.passwordHash || "");
    const passwordSaltInput = String(body.passwordSalt || "");
    const hasClientPassword = Boolean(passwordHashInput || passwordSaltInput);
    if (displayName.length < 2 || displayName.length > 60) return json({ error: "Name must be 2–60 characters." }, 400);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    if (phone && !/^\+8801[3-9]\d{8}$/.test(phone)) return json({ error: "Enter a valid Bangladesh mobile number, e.g. 01712345678." }, 400);
    if (hasClientPassword && (!isBase64Bytes(passwordHashInput, 32) || !isBase64Bytes(passwordSaltInput, 16))) {
      return json({ error: "Invalid password data." }, 400);
    }
    if (!hasClientPassword && (password.length < 6 || password.length > 128)) {
      return json({ error: "Password must be at least 6 characters (maximum 128)." }, 400);
    }
    let passwordHash = passwordHashInput;
    let passwordSalt = passwordSaltInput;
    if (!hasClientPassword) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      passwordSalt = toBase64(salt);
      passwordHash = await derivePassword(password, salt);
    }
    const userId = randomId();
    const verifiedAt = new Date().toISOString();
    try {
      await env.DB.prepare("INSERT INTO users (id, display_name, email, phone, password_hash, password_salt, email_verified_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(userId, displayName, email, phone, passwordHash, passwordSalt, verifiedAt).run();
    } catch { return json({ error: "An account with this email or mobile number may already exist." }, 409); }
    await logAuthEvent(request, env, "register_success", userId, email);
    const token = await createSession(userId, env);
    return json({ user: { id: userId, displayName, email, phone, emailVerified: true } }, 201, { "set-cookie": sessionCookie(token) });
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

  if (request.method === "POST" && url.pathname === "/api/auth/password-reset/request") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    const user = await env.DB.prepare("SELECT id, email FROM users WHERE email = ? LIMIT 1").bind(email).first();
    // Always return the same response so account existence is not disclosed.
    if (!user) return json({ sent: true });
    if (!env.GOOGLE_APPS_SCRIPT_URL || !env.GOOGLE_APPS_SCRIPT_SECRET) {
      console.error("[ONTORS password reset] Google Apps Script is not configured");
      return json({ sent: true });
    }
    const previous = await env.DB.prepare("SELECT created_at FROM password_reset_codes WHERE user_id = ?").bind(user.id).first();
    if (previous && Date.now() - Date.parse(previous.created_at) < 60000) return json({ sent: true });
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare("INSERT OR REPLACE INTO password_reset_codes (user_id, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?)")
      .bind(user.id, await sha256(user.id + ":" + code), expiresAt, now).run();
    try {
      const mail = await fetch(env.GOOGLE_APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          secret: env.GOOGLE_APPS_SCRIPT_SECRET,
          email,
          code
        }),
        redirect: "follow"
      });
      const result = await mail.json().catch(() => ({}));
      if (!mail.ok || result.success !== true) {
        console.error("[ONTORS password reset] Google Apps Script email failed", mail.status);
        await env.DB.prepare("DELETE FROM password_reset_codes WHERE user_id = ?").bind(user.id).run();
      }
    } catch (error) {
      console.error("[ONTORS password reset] Google Apps Script request failed", String(error));
      await env.DB.prepare("DELETE FROM password_reset_codes WHERE user_id = ?").bind(user.id).run();
    }
    return json({ sent: true });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/password-reset/confirm") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").trim();
    const passwordHash = String(body.passwordHash || "");
    const passwordSalt = String(body.passwordSalt || "");
    if (!email || !/^\\d{6}$/.test(code) || !isBase64Bytes(passwordHash, 32) || !isBase64Bytes(passwordSalt, 16)) {
      return json({ error: "Enter the 6-digit code and a valid new password." }, 400);
    }
    const user = await env.DB.prepare("SELECT id FROM users WHERE email = ? LIMIT 1").bind(email).first();
    if (!user) return json({ error: "Invalid or expired reset code." }, 400);
    const record = await env.DB.prepare("SELECT code_hash, expires_at, attempts FROM password_reset_codes WHERE user_id = ?").bind(user.id).first();
    if (!record || record.attempts >= 5 || record.expires_at <= new Date().toISOString()) return json({ error: "The code is invalid or expired. Request a new one." }, 400);
    if (await sha256(user.id + ":" + code) !== record.code_hash) {
      await env.DB.prepare("UPDATE password_reset_codes SET attempts = attempts + 1 WHERE user_id = ?").bind(user.id).run();
      return json({ error: "Incorrect reset code." }, 400);
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?").bind(passwordHash, passwordSalt, user.id),
      env.DB.prepare("DELETE FROM password_reset_codes WHERE user_id = ?").bind(user.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
    ]);
    await logAuthEvent(request, env, "password_reset_success", user.id, email);
    return json({ ok: true });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/password-salt") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: "Enter a valid email address." }, 400);
    }
    const row = await env.DB.prepare("SELECT password_salt FROM users WHERE email = ? LIMIT 1").bind(email).first();
    return json({ salt: row?.password_salt || DUMMY_PASSWORD_SALT });
  }

  if (request.method === "POST" && url.pathname === "/api/auth/login") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const passwordHashInput = String(body.passwordHash || "");
    if (!email || (passwordHashInput ? !isBase64Bytes(passwordHashInput, 32) : password.length < 6 || password.length > 128)) {
      return json({ error: "Enter your email and a password of at least 6 characters." }, 400);
    }
    const row = await env.DB.prepare(
      "SELECT id, display_name, email, phone, email_verified_at, profile_photo_key, password_hash, password_salt FROM users WHERE email = ? LIMIT 1",
    ).bind(email).first();
    if (!row) {
      await logAuthEvent(request, env, "login_failed", null, email);
      return json({ error: "Email or password is incorrect." }, 401);
    }
    const candidate = passwordHashInput || await derivePassword(password, fromBase64(row.password_salt));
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




  if (request.method === "POST" && url.pathname === "/api/guest/invites") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in to create an invite." }, 401);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const type = body.type === "group" ? "group" : body.type === "private" ? "private" : "";
    if (!type) return json({ error: "Choose a group or private invite." }, 400);
    const expiresHours = body.expiresHours === 0 ? 0 : [1, 24, 168].includes(Number(body.expiresHours)) ? Number(body.expiresHours) : 24;
    let conversationId = String(body.conversationId || "");
    let title = "";
    if (type === "group") {
      if (!conversationId) return json({ error: "Choose a group." }, 400);
      const group = await env.DB.prepare("SELECT id, title, is_group FROM conversations WHERE id = ?").bind(conversationId).first();
      if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found or you are not a member." }, 404);
      const inviterRole = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
      if (inviterRole?.role !== "admin") return json({ error: "Only group admins can create group guest invite links." }, 403);
      title = group.title || "Group chat";
    } else {
      conversationId = randomId();
      title = "Private guest chat";
      // Invite anchor only; each joining guest receives a separate private room.
      await env.DB.prepare("INSERT INTO conversations (id, title, is_group, created_by) VALUES (?, ?, 0, ?)").bind(conversationId, title, user.id).run();
    }
    const token = randomToken();
    const inviteId = randomId();
    const expiresAt = expiresHours ? new Date(Date.now() + expiresHours * 3600000).toISOString() : null;
    await env.DB.prepare("INSERT INTO guest_invites (id, conversation_id, invite_type, created_by, token_hash, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(inviteId, conversationId, type, user.id, await sha256(token), expiresAt).run();
    return json({ invite: { id: inviteId, type, conversationId, title, expiresAt, url: (allowedOrigins(env)[0] || url.origin) + "/guest/" + token } }, 201);
  }

  if (request.method === "GET" && url.pathname === "/api/guest/invites") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const result = await env.DB.prepare("SELECT gi.id, gi.conversation_id AS conversationId, gi.invite_type AS type, gi.expires_at AS expiresAt, gi.revoked_at AS revokedAt, gi.created_at AS createdAt, c.title FROM guest_invites gi JOIN conversations c ON c.id = gi.conversation_id WHERE gi.created_by = ? ORDER BY gi.created_at DESC LIMIT 100").bind(user.id).all();
    return json({ invites: result.results || [] });
  }

  const revokeInviteMatch = url.pathname.match(/^\/api\/guest\/invites\/([a-f0-9-]+)$/i);
  if (revokeInviteMatch && request.method === "DELETE") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const result = await env.DB.prepare("UPDATE guest_invites SET revoked_at = ? WHERE id = ? AND created_by = ? AND revoked_at IS NULL")
      .bind(new Date().toISOString(), revokeInviteMatch[1], user.id).run();
    if (!result.meta?.changes) return json({ error: "Invite not found or already revoked." }, 404);
    return json({ ok: true });
  }

  if (request.method === "POST" && url.pathname === "/api/guest/join") {
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const token = String(body.token || "").trim();
    const displayName = String(body.displayName || "").trim();
    if (!token || token.length > 128) return json({ error: "Invalid invite link." }, 400);
    if (displayName.length < 2 || displayName.length > 40) return json({ error: "Guest name must be 2–40 characters." }, 400);
    const invite = await env.DB.prepare("SELECT gi.id, gi.conversation_id, gi.invite_type, gi.expires_at, gi.created_by AS host_user_id, c.title, c.is_group, u.display_name AS host_name FROM guest_invites gi JOIN conversations c ON c.id = gi.conversation_id JOIN users u ON u.id = gi.created_by WHERE gi.token_hash = ? AND gi.revoked_at IS NULL AND (gi.expires_at IS NULL OR gi.expires_at > ?) LIMIT 1")
      .bind(await sha256(token), new Date().toISOString()).first();
    if (!invite) return json({ error: "This invite link is invalid, expired, or revoked." }, 404);
    if (invite.invite_type === "group" && !invite.is_group) return json({ error: "This group invite is no longer valid." }, 410);
    const guestToken = randomToken();
    const guestId = randomId();
    const roomConversationId = invite.invite_type === "private" ? randomId() : invite.conversation_id;
    const guestExpiresAt = new Date(Math.min(Date.now() + 86400000, invite.expires_at ? Date.parse(invite.expires_at) : Infinity)).toISOString();
    if (invite.invite_type === "private") {
      const roomTitle = "Guest: " + displayName;
      await env.DB.batch([
        env.DB.prepare("INSERT INTO conversations (id, title, is_group, created_by) VALUES (?, ?, 0, ?)").bind(roomConversationId, roomTitle, invite.host_user_id),
        env.DB.prepare("INSERT INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, 'admin')").bind(roomConversationId, invite.host_user_id),
      ]);
    }
    await env.DB.prepare("INSERT INTO guest_sessions (id, invite_id, conversation_id, display_name, token_hash, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(guestId, invite.id, roomConversationId, displayName, await sha256(guestToken), guestExpiresAt).run();
    const roomTitle = invite.invite_type === "private" ? "Private chat with " + invite.host_name : (invite.title || "Group chat");
    return json({ guestToken, guest: { id: guestId, displayName }, room: { id: roomConversationId, type: invite.invite_type, title: roomTitle, hostName: invite.host_name }, expiresAt: guestExpiresAt }, 201);

  }

  const guestMessagesMatch = url.pathname.match(/^\/api\/guest\/rooms\/([a-f0-9-]+)\/messages$/i);
  if (guestMessagesMatch && request.method === "GET") {
    const session = await guestSession(request, env, guestMessagesMatch[1]);
    if (!session) return json({ error: "Guest session expired. Open the invite link again." }, 401);
    const result = await env.DB.prepare("SELECT id, sender_id, sender_guest_id, sender_name, body, created_at FROM (SELECT m.id, m.sender_id, NULL AS sender_guest_id, u.display_name AS sender_name, m.body, m.created_at FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.conversation_id = ? UNION ALL SELECT gm.id, NULL AS sender_id, gm.guest_id AS sender_guest_id, gs.display_name AS sender_name, gm.body, gm.created_at FROM guest_messages gm JOIN guest_sessions gs ON gs.id = gm.guest_id WHERE gm.conversation_id = ?) ORDER BY created_at DESC LIMIT 100")
      .bind(session.conversation_id, session.conversation_id).all();
    return json({ messages: (result.results || []).reverse() });
  }

  if (guestMessagesMatch && request.method === "POST") {
    const session = await guestSession(request, env, guestMessagesMatch[1]);
    if (!session) return json({ error: "Guest session expired. Open the invite link again." }, 401);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const messageBody = String(body.body || "").trim();
    if (!messageBody || messageBody.length > 5000) return json({ error: "Message must be 1–5000 characters." }, 400);
    const replyToId = typeof body.replyToId === "string" ? body.replyToId : null;
    if (replyToId) {
      const replied = await env.DB.prepare("SELECT id FROM messages WHERE id = ? AND conversation_id = ? AND deleted_at IS NULL").bind(replyToId,conversationId).first();
      if (!replied) return json({ error: "The message you are replying to is no longer available." }, 404);
    }
    const previous = await env.DB.prepare("SELECT last_message_at FROM guest_sessions WHERE id = ?").bind(session.id).first();
    if (previous?.last_message_at && Date.now() - Date.parse(previous.last_message_at) < 800) return json({ error: "Please wait before sending another message." }, 429);
    const messageId = randomId();
    const createdAt = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO guest_messages (id, conversation_id, guest_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind(messageId, session.conversation_id, session.id, messageBody, createdAt),
      env.DB.prepare("UPDATE guest_sessions SET last_message_at = ? WHERE id = ?").bind(createdAt, session.id),
    ]);
    const created = { id: messageId, sender_id: null, sender_guest_id: session.id, sender_name: session.display_name, body: messageBody, created_at: createdAt };
    try { await env.CHAT_ROOMS.getByName(session.conversation_id).fetch("https://chat-room/broadcast", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "message", message: created }) }); } catch { /* Stored message remains available on refresh. */ }
    return json({ message: created }, 201);
  }

  if (request.method === "GET" && url.pathname === "/api/users/search") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const query = String(url.searchParams.get("q") || "").trim().slice(0, 80);
    if (query.length < 2) return json({ users: [] });
    const pattern = "%" + query + "%";
    const result = await env.DB.prepare(
      "SELECT id, display_name, email, phone, profile_photo_key FROM users WHERE id != ? AND (display_name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY display_name LIMIT 10",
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
    const maximumParticipants = isGroup ? 500 : 2;
    if (participantIds.length < 2 || participantIds.length > maximumParticipants) {
      return json({ error: isGroup ? "A group can have 2–500 members, including its creator." : "A direct conversation must have exactly two participants." }, 400);
    }
    const placeholders = participantIds.map(() => "?").join(",");
    const found = await env.DB.prepare(
      `SELECT id FROM users WHERE id IN (${placeholders})`,
    ).bind(...participantIds).all();
    if ((found.results || []).length !== participantIds.length) return json({ error: "One or more users were not found." }, 404);
    if (!isGroup && participantIds.length !== 2) return json({ error: "Direct conversations must have exactly two participants." }, 400);
    if (!isGroup) {
      // The pair registry is the database-level source of truth. The conditional
      // insert and registry claim run in one D1 batch transaction, preventing
      // simultaneous requests from creating two direct conversations.
      const peerId = participantIds.find((id) => id !== user.id);
      const pairKey = [user.id, peerId].sort().join(":");
      const candidateId = randomId();
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO conversations (id, title, is_group, created_by) SELECT ?, NULL, 0, ? WHERE NOT EXISTS (SELECT 1 FROM direct_conversation_pairs WHERE pair_key = ?)",
        ).bind(candidateId, user.id, pairKey),
        env.DB.prepare(
          "INSERT OR IGNORE INTO direct_conversation_pairs (pair_key, conversation_id) SELECT ?, ? WHERE EXISTS (SELECT 1 FROM conversations WHERE id = ?)",
        ).bind(pairKey, candidateId, candidateId),
        ...participantIds.map((id) => env.DB.prepare(
          "INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role) SELECT ?, ?, 'member' WHERE EXISTS (SELECT 1 FROM direct_conversation_pairs WHERE pair_key = ? AND conversation_id = ?)",
        ).bind(candidateId, id, pairKey, candidateId)),
      ]);
      const canonical = await env.DB.prepare(
        "SELECT conversation_id AS id FROM direct_conversation_pairs WHERE pair_key = ? LIMIT 1",
      ).bind(pairKey).first();
      if (!canonical) return json({ error: "Could not open this conversation. Please try again." }, 500);
      // Opening an existing chat never clears the user's per-device delete state.
      return json({ conversation: { id: canonical.id, title: null, isGroup: false, participantIds } });
    }

    const conversationId = randomId();
    const statements = [
      env.DB.prepare("INSERT INTO conversations (id, title, is_group, created_by) VALUES (?, ?, ?, ?)")
        .bind(conversationId, title || null, 1, user.id),
      ...participantIds.map((id) => env.DB.prepare(
        "INSERT INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, ?)",
      ).bind(conversationId, id, id === user.id ? "admin" : "member")),
    ];
    await env.DB.batch(statements);
    return json({ conversation: { id: conversationId, title: title || null, isGroup: true, participantIds } }, 201);
  }


  const membersMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/members$/i);
  if (membersMatch && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = membersMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    const conversation = await env.DB.prepare("SELECT is_group, member_add_policy FROM conversations WHERE id = ? LIMIT 1").bind(conversationId).first();
    if (!conversation?.is_group) return json({ error: "This is not a group conversation." }, 400);
    const result = await env.DB.prepare("SELECT u.id, u.display_name AS displayName, u.email, u.profile_photo_key AS profilePhotoKey, cm.joined_at AS joinedAt, cm.role FROM conversation_members cm JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = ? ORDER BY CASE WHEN cm.role = 'admin' THEN 0 ELSE 1 END, u.display_name COLLATE NOCASE").bind(conversationId).all();
    const groupPhoto = await env.DB.prepare("SELECT profile_photo_key FROM conversations WHERE id = ?").bind(conversationId).first();
    return json({ avatarUrl: groupPhoto?.profile_photo_key || null, memberAddPolicy: conversation.member_add_policy || "admin_approval", members: (result.results || []).map(member => ({ ...member, avatarUrl: member.profilePhotoKey ? (member.profilePhotoKey.startsWith("http://") || member.profilePhotoKey.startsWith("https://") ? member.profilePhotoKey : member.profilePhotoKey.startsWith("//") ? `https:${member.profilePhotoKey}` : `/api/media/${encodeURIComponent(member.profilePhotoKey)}`) : null })) });
  }

  const addMembersMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/members\/add$/i);
  if (addMembersMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = addMembersMatch[1];
    const group = await env.DB.prepare("SELECT is_group, member_add_policy FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    let body; try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const ids = [...new Set((Array.isArray(body.userIds) ? body.userIds : []).map(String))].filter(id => id && id !== user.id);
    if (!ids.length || ids.length > 50) return json({ error: "Select 1–50 people to add." }, 400);
    const currentCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM conversation_members WHERE conversation_id = ?").bind(conversationId).first();
    const placeholders = ids.map(() => "?").join(",");
    const found = await env.DB.prepare(`SELECT id FROM users WHERE id IN (${placeholders})`).bind(...ids).all();
    if ((found.results || []).length !== ids.length) return json({ error: "One or more selected accounts were not found." }, 404);
    const existing = await env.DB.prepare(`SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id IN (${ids.map(() => "?").join(",")})`).bind(conversationId, ...ids).all();
    const already = new Set((existing.results || []).map(row => row.user_id));
    const candidates = ids.filter(id => !already.has(id));
    if (!candidates.length) return json({ added: [], requested: [], message: "Everyone selected is already in this group." });
    if (Number(currentCount?.count || 0) + candidates.length > 500) return json({ error: "This group has reached its 500-member limit." }, 400);
    const actor = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    const canAddImmediately = actor?.role === "admin" || group.member_add_policy === "anyone";
    if (canAddImmediately) {
      await env.DB.batch(candidates.map(id => env.DB.prepare("INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, 'member')").bind(conversationId, id)));
      try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "group-members-updated" }) }); } catch {}
      return json({ added: candidates, requested: [], message: "Members added to the group." });
    }
    const createdAt = new Date().toISOString();
    await env.DB.batch(candidates.map(id => env.DB.prepare("INSERT OR IGNORE INTO group_member_add_requests (id, conversation_id, requester_id, target_user_id, created_at) VALUES (?, ?, ?, ?, ?)").bind(randomId(), conversationId, user.id, id, createdAt)));
    return json({ added: [], requested: candidates, message: "Request sent to group admins for approval." }, 202);
  }

  const groupRequestsMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/member-requests$/i);
  if (groupRequestsMatch && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = groupRequestsMatch[1];
    const group = await env.DB.prepare("SELECT is_group FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    const actor = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    if (actor?.role !== "admin") return json({ error: "Only group admins can review member requests." }, 403);
    const result = await env.DB.prepare("SELECT r.id, r.target_user_id AS targetUserId, r.created_at AS createdAt, requester.display_name AS requesterName, target.display_name AS targetName FROM group_member_add_requests r JOIN users requester ON requester.id = r.requester_id JOIN users target ON target.id = r.target_user_id WHERE r.conversation_id = ? AND r.status = 'pending' ORDER BY r.created_at ASC LIMIT 100").bind(conversationId).all();
    return json({ requests: result.results || [] });
  }

  const reviewMemberRequestMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/member-requests\/([a-f0-9-]+)$/i);
  if (reviewMemberRequestMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const [, conversationId, requestId] = reviewMemberRequestMatch;
    const group = await env.DB.prepare("SELECT is_group FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    const actor = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    if (actor?.role !== "admin") return json({ error: "Only group admins can approve member requests." }, 403);
    let body; try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const action = body.action === "approve" ? "approve" : body.action === "reject" ? "reject" : "";
    if (!action) return json({ error: "Choose approve or reject." }, 400);
    const pending = await env.DB.prepare("SELECT target_user_id FROM group_member_add_requests WHERE id = ? AND conversation_id = ? AND status = 'pending'").bind(requestId, conversationId).first();
    if (!pending) return json({ error: "This request is no longer pending." }, 404);
    if (action === "approve") {
      const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM conversation_members WHERE conversation_id = ?").bind(conversationId).first();
      if (Number(count?.count || 0) >= 500) return json({ error: "This group has reached its 500-member limit." }, 400);
      await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, 'member')").bind(conversationId, pending.target_user_id),
        env.DB.prepare("UPDATE group_member_add_requests SET status = 'approved', reviewed_by = ?, reviewed_at = ? WHERE id = ? AND status = 'pending'").bind(user.id, new Date().toISOString(), requestId),
      ]);
      try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "group-members-updated" }) }); } catch {}
      return json({ ok: true, action, userId: pending.target_user_id });
    }
    await env.DB.prepare("UPDATE group_member_add_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = ? WHERE id = ? AND status = 'pending'").bind(user.id, new Date().toISOString(), requestId).run();
    return json({ ok: true, action });
  }

  const groupPhotoMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/photo$/i);
  if (groupPhotoMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = groupPhotoMatch[1];
    const group = await env.DB.prepare("SELECT is_group FROM conversations WHERE id = ? LIMIT 1").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    const membership = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    if (membership?.role !== "admin") return json({ error: "Only group admins can change the group photo." }, 403);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json({ error: "Choose an image first." }, 400);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) return json({ error: "Use JPG, PNG or WebP up to 5 MB." }, 400);
    if (!cloudinaryConfigured(env)) return json({ error: "Group photo upload is not configured on the server." }, 503);
    const uploaded = await uploadToCloudinary(env, file, "ontors-messenger/groups/" + conversationId, "image");
    await env.DB.prepare("UPDATE conversations SET profile_photo_key = ? WHERE id = ? AND is_group = 1").bind(uploaded.url, conversationId).run();
    return json({ avatarUrl: uploaded.url });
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
    const updates = [];
    let title = null;
    if (Object.hasOwn(body, "title")) {
      title = String(body.title || "").trim();
      if (title.length < 2 || title.length > 80) return json({ error: "Group name must be 2–80 characters." }, 400);
      updates.push(["title", title]);
    }
    if (Object.hasOwn(body, "memberAddPolicy")) {
      if (!["admin_approval", "anyone"].includes(body.memberAddPolicy)) return json({ error: "Choose admin approval or anyone can add." }, 400);
      updates.push(["member_add_policy", body.memberAddPolicy]);
    }
    if (!updates.length) return json({ error: "No supported group setting supplied." }, 400);
    for (const [column, value] of updates) await env.DB.prepare("UPDATE conversations SET " + column + " = ? WHERE id = ? AND is_group = 1").bind(value, conversationId).run();
    return json({ ok: true, ...(title ? { title } : {}), ...(Object.hasOwn(body, "memberAddPolicy") ? { memberAddPolicy: body.memberAddPolicy } : {}) });
  }

  const memberRoleMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/members\/([a-f0-9-]+)\/role$/i);
  if (memberRoleMatch && request.method === "PATCH") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const [, conversationId, targetUserId] = memberRoleMatch;
    const group = await env.DB.prepare("SELECT is_group, created_by FROM conversations WHERE id = ?").bind(conversationId).first();
    if (!group?.is_group || !await requireMembership(env, conversationId, user.id)) return json({ error: "Group not found." }, 404);
    const actor = await env.DB.prepare("SELECT role FROM conversation_members WHERE conversation_id = ? AND user_id = ?").bind(conversationId, user.id).first();
    if (actor?.role !== "admin") return json({ error: "Only group admins can manage roles." }, 403);
    if (targetUserId === group.created_by) return json({ error: "The group creator must remain an admin." }, 400);
    if (!await requireMembership(env, conversationId, targetUserId)) return json({ error: "Member not found." }, 404);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const role = body.role === "admin" ? "admin" : body.role === "member" ? "member" : "";
    if (!role) return json({ error: "Choose admin or member role." }, 400);
    await env.DB.prepare("UPDATE conversation_members SET role = ? WHERE conversation_id = ? AND user_id = ?").bind(role, conversationId, targetUserId).run();
    return json({ ok: true, userId: targetUserId, role });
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
    // Revoke the removed member's already-open live connection immediately.
    try {
      await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/close-user", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: targetUserId }),
      });
    } catch { /* Membership deletion still blocks future handshakes and events. */ }
    return json({ ok: true, removedUserId: targetUserId });
  }
  const liveMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/live$/i);
  if (liveMatch && request.method === "GET") {
    const conversationId = liveMatch[1];
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return json({ error: "WebSocket upgrade required." }, 426);
    // Never forward client-supplied identity headers to the Durable Object.
    // These headers are an internal Worker-to-DO trust boundary.
    const headers = new Headers(request.headers);
    for (const name of [
      "x-chat-user-id", "x-chat-guest-id", "x-chat-guest-name",
      "x-chat-user-name", "x-chat-avatar-url", "x-chat-conversation-id",
      "x-chat-hide-presence",
    ]) headers.delete(name);
    const guestToken = url.searchParams.get("guestToken") || "";
    if (guestToken) {
      const guestRequest = new Request(request.url, { headers: { authorization: "Bearer " + guestToken } });
      const guest = await guestSession(guestRequest, env, conversationId);
      if (!guest) return json({ error: "Guest session expired or invite revoked." }, 401);
      headers.set("x-chat-guest-id", guest.id);
      headers.set("x-chat-guest-name", guest.display_name);
      headers.set("x-chat-conversation-id", conversationId);
    } else {
      const user = await currentUser(request, env);
      if (!user || !await requireMembership(env, conversationId, user.id) || await isConversationDeletedForUser(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
      headers.set("x-chat-user-id", user.id);
      headers.set("x-chat-conversation-id", conversationId);
      headers.set("x-chat-user-name", user.display_name || "Someone");
      headers.set("x-chat-avatar-url", user.profile_photo_key || "");
      const privacy = await env.DB.prepare("SELECT restricted_at FROM conversation_user_settings WHERE conversation_id = ? AND user_id = ?").bind(conversationId,user.id).first();
      if (privacy?.restricted_at) headers.set("x-chat-hide-presence", "1");
    }
    return env.CHAT_ROOMS.getByName(conversationId).fetch(new Request("https://chat-room/live", { headers }));
  }


  // Per-user conversation controls: archive, restrict, delete-chat, block.
  const settingsMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/settings$/i);
  if (settingsMatch && request.method === "PATCH") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = settingsMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    let body; try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const allowed = ["archived", "restricted", "secretEnabled"];
    if (!allowed.some(key => Object.hasOwn(body, key))) return json({ error: "No supported setting supplied." }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO conversation_user_settings (conversation_id,user_id) VALUES (?,?)").bind(conversationId,user.id).run();
    const updates = [];
    if (Object.hasOwn(body,"archived")) updates.push(["archived_at", body.archived ? new Date().toISOString() : null]);
    if (Object.hasOwn(body,"restricted")) updates.push(["restricted_at", body.restricted ? new Date().toISOString() : null]);
    if (Object.hasOwn(body,"secretEnabled")) updates.push(["secret_enabled", body.secretEnabled ? 1 : 0]);
    for (const [column,value] of updates) await env.DB.prepare("UPDATE conversation_user_settings SET " + column + " = ? WHERE conversation_id = ? AND user_id = ?").bind(value,conversationId,user.id).run();
    return json({ ok: true });
  }

  const blockMatch = url.pathname.match(/^\/api\/users\/([a-f0-9-]+)\/block$/i);
  if (blockMatch && (request.method === "POST" || request.method === "DELETE")) {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const targetId = blockMatch[1];
    if (targetId === user.id || !await env.DB.prepare("SELECT 1 FROM users WHERE id = ?").bind(targetId).first()) return json({ error: "User not found." }, 404);
    if (request.method === "POST") await env.DB.prepare("INSERT OR IGNORE INTO user_blocks (blocker_id,blocked_id) VALUES (?,?)").bind(user.id,targetId).run();
    else await env.DB.prepare("DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?").bind(user.id,targetId).run();
    return json({ ok: true, blocked: request.method === "POST" });
  }


  const seenMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/messages\/([a-f0-9-]+)\/seen$/i);
  if (seenMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const [, conversationId, messageId] = seenMatch;
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    const message = await env.DB.prepare("SELECT sender_id FROM messages WHERE id = ? AND conversation_id = ?").bind(messageId,conversationId).first();
    if (!message || message.sender_id === user.id) return json({ ok: true, expiresAt: null });
    const secret = await env.DB.prepare("SELECT 1 AS enabled FROM conversation_user_settings WHERE conversation_id = ? AND secret_enabled = 1 LIMIT 1").bind(conversationId).first();
    const now = new Date().toISOString();
    const expiresAt = secret?.enabled ? new Date(Date.now()+60000).toISOString() : null;
    await env.DB.prepare("UPDATE messages SET seen_at = COALESCE(seen_at, ?), seen_by_user_id = COALESCE(seen_by_user_id, ?), expires_at = COALESCE(expires_at, ?) WHERE id = ?").bind(now,user.id,expiresAt,messageId).run();
    const row = await env.DB.prepare("SELECT expires_at FROM messages WHERE id = ?").bind(messageId).first();
    const privacy = await env.DB.prepare("SELECT restricted_at FROM conversation_user_settings WHERE conversation_id = ? AND user_id = ?").bind(conversationId,user.id).first();
    if (!privacy?.restricted_at) {
      const reader = await env.DB.prepare("SELECT profile_photo_key FROM users WHERE id = ?").bind(user.id).first();
      try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({type:"message-seen",messageId,userId:user.id,avatarUrl:reader?.profile_photo_key || null})}); } catch {}
    }
    if (row?.expires_at && !privacy?.restricted_at) {
      try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({type:"secret-expiry",messageId,expiresAt:row.expires_at})}); } catch {}
    }
    return json({ ok: true, expiresAt: row?.expires_at || null });
  }


  const reactionMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/messages\/([a-f0-9-]+)\/reactions$/i);
  if (reactionMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const [, conversationId, messageId] = reactionMatch;
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    let body; try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const emoji = String(body.emoji || "");
    // Accept emoji sequences from the full picker, including flags, skin tones and joined emoji.
    const isEmojiReaction = emoji.length > 0 && emoji.length <= 64 && !/[\s\u0000-\u001F\u007F]/u.test(emoji);
    const message = await env.DB.prepare("SELECT id FROM messages WHERE id = ? AND conversation_id = ? AND deleted_at IS NULL").bind(messageId, conversationId).first();
    if (!message) return json({ error: "Message not found." }, 404);
    if (!isEmojiReaction) return json({ error: "Unsupported reaction." }, 400);
    const existing = await env.DB.prepare("SELECT emoji FROM message_reactions WHERE message_id = ? AND user_id = ?").bind(messageId, user.id).first();
    if (existing) await env.DB.prepare("DELETE FROM message_reactions WHERE message_id = ? AND user_id = ?").bind(messageId, user.id).run();
    if (!existing || existing.emoji !== emoji) {
      await env.DB.prepare("INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)").bind(messageId, user.id, emoji).run();
    }
    const rows = await env.DB.prepare("SELECT r.emoji, r.user_id, u.display_name FROM message_reactions r JOIN users u ON u.id = r.user_id WHERE r.message_id = ? ORDER BY r.created_at ASC").bind(messageId).all();
    const grouped = new Map();
    for (const row of rows.results || []) { if (!grouped.has(row.emoji)) grouped.set(row.emoji, []); grouped.get(row.emoji).push({ user_id: row.user_id, display_name: row.display_name }); }
    const reactions = [...grouped.entries()].map(([key, users]) => ({ emoji: key, count: users.length, reacted: users.some(person => person.user_id === user.id), users }));
    try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "message-reactions", messageId, reactions }) }); } catch {}
    return json({ ok: true, reactions });
  }

  const messageActionMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/messages\/([a-f0-9-]+)$/i);
  if (messageActionMatch && (request.method === "DELETE" || request.method === "PATCH")) {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const [, conversationId, messageId] = messageActionMatch;
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    let body; try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const message = await env.DB.prepare("SELECT id,sender_id FROM messages WHERE id = ? AND conversation_id = ?").bind(messageId,conversationId).first();
    if (!message) return json({ error: "Message not found." }, 404);
    if (request.method === "PATCH") {
      if (message.sender_id !== user.id) return json({ error: "Only the sender can edit this message." }, 403);
      const fullMessage = await env.DB.prepare("SELECT deleted_at FROM messages WHERE id = ?").bind(messageId).first();
      if (fullMessage?.deleted_at) return json({ error: "Deleted messages cannot be edited." }, 400);
      const editedBody = String(body.body || "").trim();
      if (!editedBody || editedBody.length > 5000) return json({ error: "Message must be 1–5000 characters." }, 400);
      await env.DB.prepare("UPDATE messages SET body = ?, edited_at = ? WHERE id = ?").bind(editedBody, new Date().toISOString(), messageId).run();
      const updated = await env.DB.prepare("SELECT id, body, edited_at FROM messages WHERE id = ?").bind(messageId).first();
      try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "message-edited", messageId, body: updated.body, editedAt: updated.edited_at }) }); } catch {}
      return json({ ok: true, message: updated });
    }
    if (body.forEveryone === true) {
      if (message.sender_id !== user.id) return json({ error: "Only the sender can delete this message for everyone." }, 403);
      await env.DB.prepare("UPDATE messages SET deleted_at = ?, body = 'This message was deleted' WHERE id = ?").bind(new Date().toISOString(),messageId).run();
    } else {
      await env.DB.prepare("INSERT OR IGNORE INTO message_hidden_for (message_id,user_id) VALUES (?,?)").bind(messageId,user.id).run();
    }
    if (body.forEveryone === true) {
      try { await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({type:"message-deleted",messageId,forEveryone:true})}); } catch {}
    }
    return json({ ok: true });
  }

  const deleteChatMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/delete-chat$/i);
  if (deleteChatMatch && request.method === "DELETE") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = deleteChatMatch[1];
    if (!await requireMembership(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    await env.DB.prepare("INSERT OR IGNORE INTO conversation_user_settings (conversation_id,user_id) VALUES (?,?)").bind(conversationId,user.id).run();
    const deletedAt = new Date().toISOString();
    await env.DB.prepare("UPDATE conversation_user_settings SET deleted_at = ?, cleared_at = ? WHERE conversation_id = ? AND user_id = ?").bind(deletedAt, deletedAt, conversationId, user.id).run();
    // Immediately close this user's existing sockets so deleted chats stop receiving live events.
    try {
      await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/close-user", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
    } catch { /* The persisted delete state still blocks future connections and API access. */ }
    return json({ ok: true });
  }

  const messagesMatch = url.pathname.match(/^\/api\/conversations\/([a-f0-9-]+)\/messages$/i);
  if (messagesMatch && request.method === "GET") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = messagesMatch[1];
    if (!await requireMembership(env, conversationId, user.id) || await isConversationDeletedForUser(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    const now = new Date().toISOString();
    await env.DB.prepare("DELETE FROM messages WHERE conversation_id = ? AND expires_at IS NOT NULL AND expires_at <= ?").bind(conversationId, now).run();
    const result = await env.DB.prepare(
      `SELECT id, sender_id, sender_guest_id, sender_name, sender_avatar_url, body, created_at, seen_at, seen_by_avatar_url, expires_at, deleted_at, edited_at, reply_to_id, reply_body, reply_sender_name
       FROM (
         SELECT m.id, m.sender_id, NULL AS sender_guest_id, u.display_name AS sender_name,
           u.profile_photo_key AS sender_avatar_url, m.body, m.created_at, m.seen_at,
           (SELECT seen_user.profile_photo_key FROM users seen_user WHERE seen_user.id = m.seen_by_user_id) AS seen_by_avatar_url,
           m.expires_at, m.deleted_at, m.edited_at, m.reply_to_id,
           replied.body AS reply_body, reply_user.display_name AS reply_sender_name
         FROM messages m JOIN users u ON u.id = m.sender_id
         LEFT JOIN messages replied ON replied.id = m.reply_to_id
         LEFT JOIN users reply_user ON reply_user.id = replied.sender_id
         WHERE m.conversation_id = ?
           AND (m.expires_at IS NULL OR m.expires_at > ?)
           AND m.created_at > COALESCE((SELECT cus.cleared_at FROM conversation_user_settings cus WHERE cus.conversation_id = m.conversation_id AND cus.user_id = ?), '')
           AND NOT EXISTS (SELECT 1 FROM message_hidden_for h WHERE h.message_id = m.id AND h.user_id = ?)
         UNION ALL
         SELECT gm.id, NULL AS sender_id, gm.guest_id AS sender_guest_id,
           gs.display_name AS sender_name, NULL AS sender_avatar_url, gm.body, gm.created_at,
           NULL AS seen_at, NULL AS seen_by_avatar_url, NULL AS expires_at, NULL AS deleted_at, NULL AS edited_at, NULL AS reply_to_id,
           NULL AS reply_body, NULL AS reply_sender_name
         FROM guest_messages gm JOIN guest_sessions gs ON gs.id = gm.guest_id
         WHERE gm.conversation_id = ?
           AND gm.created_at > COALESCE((SELECT cus.cleared_at FROM conversation_user_settings cus WHERE cus.conversation_id = gm.conversation_id AND cus.user_id = ?), '')
       ) ORDER BY created_at DESC LIMIT 100`,
    ).bind(conversationId, now, user.id, user.id, conversationId, user.id).all();
    const messages = (result.results || []).reverse();
    const ids = messages.filter(item => item.sender_id).map(item => item.id);
    if (ids.length) {
      const placeholders = ids.map(() => '?').join(',');
      const reactionRows = await env.DB.prepare(`SELECT r.message_id, r.emoji, r.user_id, u.display_name
        FROM message_reactions r JOIN users u ON u.id = r.user_id
        WHERE r.message_id IN (${placeholders}) ORDER BY r.created_at ASC`).bind(...ids).all();
      const grouped = new Map();
      for (const row of reactionRows.results || []) {
        if (!grouped.has(row.message_id)) grouped.set(row.message_id, new Map());
        const byEmoji = grouped.get(row.message_id);
        if (!byEmoji.has(row.emoji)) byEmoji.set(row.emoji, []);
        byEmoji.get(row.emoji).push({ user_id: row.user_id, display_name: row.display_name });
      }
      for (const message of messages) message.reactions = [...(grouped.get(message.id) || new Map()).entries()].map(([emoji, users]) => ({ emoji, count: users.length, reacted: users.some(person => person.user_id === user.id), users }));
    } else for (const message of messages) message.reactions = [];
    return json({ messages });
  }

  if (messagesMatch && request.method === "POST") {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in." }, 401);
    const conversationId = messagesMatch[1];
    if (!await requireMembership(env, conversationId, user.id) || await isConversationDeletedForUser(env, conversationId, user.id)) return json({ error: "Conversation not found." }, 404);
    let body;
    try { body = await readBody(request); } catch { return json({ error: "Invalid request body." }, 400); }
    const messageBody = String(body.body || "").trim();
    if (!messageBody || messageBody.length > 5000) return json({ error: "Message must be 1–5000 characters." }, 400);
    const replyToId = typeof body.replyToId === "string" && body.replyToId.trim() ? body.replyToId.trim() : null;
    if (replyToId) {
      const replyTarget = await env.DB.prepare("SELECT id FROM messages WHERE id = ? AND conversation_id = ? AND deleted_at IS NULL LIMIT 1").bind(replyToId, conversationId).first();
      if (!replyTarget) return json({ error: "The message you are replying to is no longer available." }, 400);
    }
    const peer = await env.DB.prepare("SELECT cm.user_id FROM conversation_members cm JOIN conversations c ON c.id = cm.conversation_id WHERE cm.conversation_id = ? AND cm.user_id != ? AND c.is_group = 0 LIMIT 1").bind(conversationId,user.id).first();
    if (peer) {
      const blocked = await env.DB.prepare("SELECT 1 FROM user_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1").bind(peer.user_id,user.id,user.id,peer.user_id).first();
      if (blocked) return json({ error: "This conversation is unavailable because one participant has blocked the other." }, 403);
    }
    // Sending a message never clears either participant's per-user delete state.
    // A deleted chat stays hidden for that user, even when the other participant messages.
    const messageId = randomId();
    await env.DB.prepare(
      "INSERT INTO messages (id, conversation_id, sender_id, body, reply_to_id) VALUES (?, ?, ?, ?, ?)",
    ).bind(messageId, conversationId, user.id, messageBody, replyToId).run();
    if (peer) {
      // Ensure the peer has a settings row, but never unhide a chat they deleted.
      await env.DB.prepare("INSERT OR IGNORE INTO conversation_user_settings (conversation_id, user_id) VALUES (?, ?)").bind(conversationId, peer.user_id).run();
    }
    const created = await env.DB.prepare(
      "SELECT m.id, m.sender_id, u.display_name AS sender_name, u.profile_photo_key AS sender_avatar_url, m.body, m.created_at, m.reply_to_id, replied.body AS reply_body, reply_user.display_name AS reply_sender_name FROM messages m JOIN users u ON u.id = m.sender_id LEFT JOIN messages replied ON replied.id = m.reply_to_id LEFT JOIN users reply_user ON reply_user.id = replied.sender_id WHERE m.id = ?",
    ).bind(messageId).first();
    try {
      await env.CHAT_ROOMS.getByName(conversationId).fetch("https://chat-room/broadcast", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "message", message: created }),
      });
    } catch { /* Message remains stored in D1 if live delivery is temporarily unavailable. */ }
    if (ctx?.waitUntil) ctx.waitUntil(sendMessagePushes(env, conversationId, user.id, created.sender_name, messageBody, messageId));
    return json({ message: created }, 201);
  }

  return json({ error: "Not found." }, 404);
}



async function sendCallPushes(env, conversationId, senderId, callerName, mode, onlineUserIds = []) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return;
  const recipients = await env.DB.prepare(
    "SELECT cm.user_id, ns.preferences_json FROM conversation_members cm LEFT JOIN conversation_user_settings cus ON cus.conversation_id = cm.conversation_id AND cus.user_id = cm.user_id LEFT JOIN notification_preferences ns ON ns.user_id = cm.user_id WHERE cm.conversation_id = ? AND cm.user_id != ? AND cus.deleted_at IS NULL",
  ).bind(conversationId, senderId).all();
  const online = new Set(onlineUserIds);
  for (const recipient of recipients.results || []) {
    if (online.has(recipient.user_id)) continue;
    let preferences = {};
    try { preferences = recipient.preferences_json ? JSON.parse(recipient.preferences_json) : {}; } catch {}
    if (preferences.enabled === false || preferences.desktop === false || preferences.calls === false) continue;
    const subscriptions = await env.DB.prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?").bind(recipient.user_id).all();
    const payload = JSON.stringify({
      title: String(callerName || "Someone") + " is calling",
      body: mode === "video" ? "Incoming video call" : "Incoming audio call",
      icon: "/ontors-messenger-logo.png",
      badge: "/ontors-messenger-logo.png",
      tag: "ontors-call-" + conversationId,
      data: { conversationId, url: "/?conversation=" + encodeURIComponent(conversationId), call: true },
      requireInteraction: true,
      silent: preferences.sound === false,
      timestamp: Date.now(),
    });
    await Promise.allSettled((subscriptions.results || []).map(async (row) => {
      try {
        const result = await WebPush.send({
          subscription: { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          payload,
          vapid: { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
          ttl: 45, urgency: "high",
        });
        if (result.kind === "gone") await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(row.endpoint).run();
      } catch (error) {
        if (error?.status === 404 || error?.status === 410) await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(row.endpoint).run();
        else console.warn("[ONTORS push] call delivery failed:", error?.status || error?.message || "unknown error");
      }
    }));
  }
}

export class ChatRoom {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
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
    if (url.pathname === "/close-user" && request.method === "POST") {
      const body = await request.json();
      if (typeof body.userId !== "string" || !body.userId) return new Response("Bad request", { status: 400 });
      for (const socket of this.ctx.getWebSockets()) {
        try {
          if (socket.deserializeAttachment()?.userId === body.userId) socket.close(4001, "Conversation deleted");
        } catch {}
      }
      return new Response("ok");
    }
    if (url.pathname === "/live" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const userId = request.headers.get("x-chat-user-id");
      const guestId = request.headers.get("x-chat-guest-id");
      const guestName = request.headers.get("x-chat-guest-name");
      const displayName = request.headers.get("x-chat-user-name") || guestName || "Someone";
      const hidePresence = request.headers.get("x-chat-hide-presence") === "1";
      if (!userId && !guestId) return new Response("Unauthorized", { status: 401 });
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment({ userId, guestId, guestName, displayName, avatarUrl: request.headers.get("x-chat-avatar-url") || null, conversationId: request.headers.get("x-chat-conversation-id") || null, hidePresence });
      if (!hidePresence) {
        if (userId) { try { await this.env.DB.prepare("UPDATE users SET last_seen_at = NULL WHERE id = ?").bind(userId).run(); } catch { /* Last-seen migration may not be applied yet. */ } }
        for (const existing of this.ctx.getWebSockets()) {
          if (existing === pair[1]) continue;
          try {
            const peer = existing.deserializeAttachment();
            if (peer?.userId && peer.userId !== userId) pair[1].send(JSON.stringify({ type: "presence", userId: peer.userId, online: true }));
          } catch {}
        }
        this.broadcast({ type: "presence", userId: userId || guestId, guestId: guestId || null, guestName: guestName || null, online: true });
      }
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return new Response("Not found", { status: 404 });
  }
  async webSocketMessage(socket, message) {
    if (message === "ping") { try { socket.send("pong"); } catch {} return; }
    if (typeof message !== "string" || message.length > 65536) return;
    try {
      const payload = JSON.parse(message);
      const attachment = socket.deserializeAttachment();
      if (!attachment?.userId) return; // Guests cannot start or join calls.

      // Re-check membership on every client-originated event. A socket opened
      // before a member was removed/restricted/deleted must not retain access.
      const conversationId = attachment.conversationId;
      if (!conversationId) return; // Support sockets are server-push only.
      const access = await this.env.DB.prepare(
        "SELECT 1 FROM conversation_members cm LEFT JOIN conversation_user_settings cus ON cus.conversation_id = cm.conversation_id AND cus.user_id = cm.user_id WHERE cm.conversation_id = ? AND cm.user_id = ? AND cus.deleted_at IS NULL LIMIT 1"
      ).bind(conversationId, attachment.userId).first();
      if (!access) {
        try { socket.close(4003, "Conversation access revoked"); } catch {}
        return;
      }

      if (payload.type === "typing" && typeof payload.isTyping === "boolean") {
        this.broadcast({ type: "typing", userId: attachment.userId, displayName: attachment.displayName || "Someone", avatarUrl: attachment.avatarUrl || null, isTyping: payload.isTyping }, socket);
        return;
      }
      const callTypes = new Set(["call-invite", "call-join", "call-peer", "call-signal", "call-leave", "call-end", "call-reject", "call-whiteboard", "call-camera-state"]);
      if (!callTypes.has(payload.type) || typeof payload.callId !== "string" || payload.callId.length > 100) return;
      // WebSocket clients cannot attach custom headers, so avatarUrl in the
      // socket attachment may be empty. Resolve the authenticated participant's
      // current profile photo from D1 before forwarding call identity events.
      if (["call-invite", "call-join", "call-peer"].includes(payload.type)) {
        try {
          const profile = await this.env.DB.prepare(
            "SELECT display_name, email, phone, profile_photo_key FROM users WHERE id = ? LIMIT 1"
          ).bind(attachment.userId).first();
          const storedPhoto = profile?.profile_photo_key ? String(profile.profile_photo_key).trim() : "";
          attachment.avatarUrl = !storedPhoto
            ? null
            : /^https?:\/\//i.test(storedPhoto)
              ? storedPhoto
              : storedPhoto.startsWith("//")
                ? "https:" + storedPhoto
                : "/api/media/" + encodeURIComponent(storedPhoto);
          attachment.profileEmail = profile?.email || null;
          attachment.profilePhone = profile?.phone || null;
          socket.serializeAttachment(attachment);
        } catch {
          attachment.avatarUrl = attachment.avatarUrl || null;
        }
      }

      const callSockets = this.ctx.getWebSockets();
      const matchingCallSockets = callSockets.filter((candidate) => {
        try {
          const item = candidate.deserializeAttachment();
          return item?.conversationId === conversationId && item?.activeCallId === payload.callId;
        } catch { return false; }
      });
      if (payload.type === "call-whiteboard") {
        if (attachment.activeCallId !== payload.callId || !["open", "update", "close"].includes(payload.action)) return;
        if (payload.action !== "close") {
          if (!Array.isArray(payload.elements) || payload.elements.length > 100) return;
          let encoded; try { encoded = JSON.stringify(payload.elements); } catch { return; }
          if (encoded.length > 18000) return;
          for (const item of payload.elements) {
            if (!item || typeof item !== "object" || !["stroke", "text", "board"].includes(item.type)) return;
            if (item.type === "text" && (typeof item.text !== "string" || item.text.length > 300)) return;
            if (item.type === "board" && !["glass", "mint", "blue", "smoke", "dark"].includes(item.color)) return;
            if (item.type === "stroke" && (!Array.isArray(item.points) || item.points.length > 400)) return;
          }
        }
        const event = { type: "call-whiteboard", callId: payload.callId, action: payload.action, ownerId: attachment.userId, ownerName: String(attachment.displayName || "Participant").slice(0, 40), elements: payload.action === "close" ? [] : payload.elements };
        for (const candidate of this.ctx.getWebSockets()) { if (candidate === socket) continue; try { if (candidate.deserializeAttachment()?.conversationId === conversationId && candidate.deserializeAttachment()?.activeCallId === payload.callId) candidate.send(JSON.stringify(event)); } catch {} }
        return;
      }
      if (payload.type === "call-invite") {
        if (attachment.activeCallId && attachment.activeCallId !== payload.callId) {
          socket.send(JSON.stringify({ type: "call-reject", callId: payload.callId, reason: "You are already in another call." }));
          return;
        }
        // The invite itself establishes the call owner; an arbitrary callId
        // cannot be used to create a joinable room.
        attachment.activeCallId = payload.callId;
        attachment.activeCallMode = payload.mode === "video" ? "video" : "audio";
        attachment.activeCallIsGroup = payload.isGroupCall === true;
        attachment.callInitiatorId = attachment.userId;
        socket.serializeAttachment(attachment);
        // Notify every other connected participant in this conversation immediately.
        // Without this broadcast, recipients never receive the live invite and any
        // later call-join is correctly rejected because no active peer is visible.
        this.broadcast({
          type: "call-invite",
          callId: payload.callId,
          fromUserId: attachment.userId,
          displayName: attachment.displayName || "Someone",
          avatarUrl: attachment.avatarUrl || null,
          callerEmail: attachment.profileEmail || null,
          callerPhone: attachment.profilePhone || null,
          mode: attachment.activeCallMode,
        }, socket);
        const onlineUserIds = callSockets.map((candidate) => {
          try { return candidate.deserializeAttachment()?.userId; } catch { return null; }
        }).filter(Boolean);
        if (attachment.conversationId && this.ctx.waitUntil) {
          this.ctx.waitUntil(sendCallPushes(this.env, attachment.conversationId, attachment.userId, attachment.displayName, attachment.activeCallMode, onlineUserIds));
        }
      }
      if (payload.type === "call-camera-state") {
        if (typeof payload.enabled !== "boolean" || attachment.activeCallId !== payload.callId) return;
        for (const candidate of this.ctx.getWebSockets()) {
          if (candidate === socket) continue;
          try {
            if (candidate.deserializeAttachment()?.conversationId === conversationId && candidate.deserializeAttachment()?.activeCallId === payload.callId) {
              candidate.send(JSON.stringify({
                type: "call-camera-state",
                callId: payload.callId,
                fromUserId: attachment.userId,
                enabled: payload.enabled,
              }));
            }
          } catch {}
        }
        return;
      }
      if (payload.type === "call-join") {
        const activePeers = matchingCallSockets.filter(candidate => candidate !== socket);
        const ownCall = attachment.activeCallId === payload.callId;
        if (!ownCall && activePeers.length === 0) {
          socket.send(JSON.stringify({ type: "call-reject", callId: payload.callId, reason: "This call is no longer active or you were not invited." }));
          return;
        }
        if (attachment.activeCallId && attachment.activeCallId !== payload.callId) {
          socket.send(JSON.stringify({ type: "call-reject", callId: payload.callId, reason: "You are already in another call." }));
          return;
        }
        const peerAttachments = activePeers.map(candidate => {
          try { return candidate.deserializeAttachment(); } catch { return null; }
        }).filter(Boolean);
        const existingCallMode = peerAttachments.map(item => item.activeCallMode).find(Boolean);
        const callMode = existingCallMode || attachment.activeCallMode || (payload.mode === "video" ? "video" : "audio");
        const maximum = callMode === "video" ? 8 : 12;
        if (!ownCall && matchingCallSockets.length >= maximum) {
          socket.send(JSON.stringify({ type: "call-reject", callId: payload.callId, reason: "This call has reached its participant limit." }));
          return;
        }
        attachment.activeCallId = payload.callId;
        attachment.activeCallMode = callMode;
        attachment.activeCallIsGroup = payload.isGroupCall === true || attachment.activeCallIsGroup === true || peerAttachments.some(item => item.activeCallIsGroup === true);
        attachment.callInitiatorId = peerAttachments[0]?.callInitiatorId || attachment.callInitiatorId || attachment.userId;
        socket.serializeAttachment(attachment);
        this.broadcast({ type: payload.type, callId: payload.callId, fromUserId: attachment.userId, displayName: String(payload.displayName || "").slice(0, 40), avatarUrl: attachment.avatarUrl || null, mode: callMode }, socket);
        return;
      }
      if (payload.type === "call-signal" || payload.type === "call-peer") {
        if (attachment.activeCallId !== payload.callId || typeof payload.toUserId !== "string") return;
        if (payload.type === "call-signal" && (!payload.signal || typeof payload.signal !== "object")) return;
        const target = callSockets.filter(candidate => {
          if (candidate === socket) return false;
          try {
            const item = candidate.deserializeAttachment();
            return item?.conversationId === conversationId && item?.userId === payload.toUserId && item?.activeCallId === payload.callId;
          } catch { return false; }
        });
        const outgoing = payload.type === "call-signal"
          ? { type: payload.type, callId: payload.callId, fromUserId: attachment.userId, toUserId: payload.toUserId, signal: payload.signal }
          : { type: payload.type, callId: payload.callId, fromUserId: attachment.userId, toUserId: payload.toUserId, displayName: String(payload.displayName || "").slice(0, 40), avatarUrl: attachment.avatarUrl || null };
        for (const candidate of target) { try { candidate.send(JSON.stringify(outgoing)); } catch {} }
        return;
      }
      if (payload.type === "call-reject") {
        if (matchingCallSockets.length === 0) return;
        this.broadcast({ type: payload.type, callId: payload.callId, fromUserId: attachment.userId, reason: String(payload.reason || "Call declined").slice(0, 160) }, socket);
        return;
      }
      if (payload.type === "call-leave" || payload.type === "call-end") {
        if (attachment.activeCallId !== payload.callId) return;
        // In a one-to-one call, either participant hanging up ends the call
        // for both sides. Group calls keep the existing per-participant leave
        // behavior unless an explicit call-end event is sent.
        const participantIds = new Set(matchingCallSockets.map(candidate => {
          try { return candidate.deserializeAttachment()?.userId; } catch { return null; }
        }).filter(Boolean));
        const endEntireCall = payload.type === "call-end" || (!attachment.activeCallIsGroup && payload.type === "call-leave" && participantIds.size <= 2);
        if (endEntireCall) {
          for (const candidate of callSockets) {
            try {
              const item = candidate.deserializeAttachment();
              if (item?.conversationId === conversationId && item?.activeCallId === payload.callId) {
                delete item.activeCallId; delete item.activeCallMode; delete item.activeCallIsGroup; delete item.callInitiatorId;
                candidate.serializeAttachment(item);
              }
            } catch {}
          }
          this.broadcast({ type: "call-end", callId: payload.callId, fromUserId: attachment.userId }, socket);
        } else {
          delete attachment.activeCallId; delete attachment.activeCallMode; delete attachment.activeCallIsGroup; delete attachment.callInitiatorId;
          socket.serializeAttachment(attachment);
          this.broadcast({ type: "call-leave", callId: payload.callId, fromUserId: attachment.userId }, socket);
        }
        return;
      }
    } catch {}
  }
  async webSocketClose(socket) {
    const attachment = socket.deserializeAttachment();
    if (attachment?.activeCallId && attachment?.userId) this.broadcast({ type: "call-leave", callId: attachment.activeCallId, fromUserId: attachment.userId });
    if ((attachment?.userId || attachment?.guestId) && !attachment?.hidePresence) {
      const userId = attachment.userId || null;
      const anotherConnection = userId && this.ctx.getWebSockets().some(candidate => {
        if (candidate === socket) return false;
        try { return candidate.deserializeAttachment()?.userId === userId; } catch { return false; }
      });
      if (!anotherConnection) {
        const lastSeenAt = new Date().toISOString();
        try { await this.env.DB.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(lastSeenAt, userId).run(); } catch { /* Last-seen migration may not be applied yet. */ }
        this.broadcast({ type: "presence", userId: userId || attachment.guestId, guestId: attachment.guestId || null, guestName: attachment.guestName || null, online: false, lastSeenAt });
      }
    }
    try { socket.close(); } catch {}
  }
  webSocketError(socket) { this.webSocketClose(socket).catch(() => { try { socket.close(1011, "Socket error"); } catch {} }); }
}

export class PresenceRoom {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  broadcast(payload, except = null) {
    const encoded = JSON.stringify(payload);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === except) continue;
      try { socket.send(encoded); } catch { try { socket.close(1011, "Delivery failed"); } catch {} }
    }
  }
  async fetch(request) {
    if (new URL(request.url).pathname !== "/live" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("Not found", { status: 404 });
    const userId = request.headers.get("x-presence-user-id");
    if (!userId) return new Response("Unauthorized", { status: 401 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ userId });
    const onlineUsers = [...new Set(this.ctx.getWebSockets().map(socket => {
      try { return socket.deserializeAttachment()?.userId || null; } catch { return null; }
    }).filter(Boolean))];
    try { pair[1].send(JSON.stringify({ type: "presence-snapshot", users: onlineUsers })); } catch {}
        if (userId) { try { await this.env.DB.prepare("UPDATE users SET last_seen_at = NULL WHERE id = ?").bind(userId).run(); } catch { /* Last-seen migration may not be applied yet. */ } }
    this.broadcast({ type: "presence", userId, online: true });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(socket, message) {
    if (message === "ping") { try { socket.send("pong"); } catch {} }
  }
  async webSocketClose(socket) {
    const attachment = socket.deserializeAttachment();
    const userId = attachment?.userId;
    if (userId && !this.ctx.getWebSockets().some(candidate => {
      try { return candidate !== socket && candidate.deserializeAttachment()?.userId === userId; } catch { return false; }
    })) {
      const lastSeenAt = new Date().toISOString();
      try { await this.env.DB.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(lastSeenAt, userId).run(); } catch { /* Last-seen migration may not be applied yet. */ }
      this.broadcast({ type: "presence", userId, online: false, lastSeenAt });
    }
    try { socket.close(); } catch {}
  }
  webSocketError(socket) { this.webSocketClose(socket).catch(() => { try { socket.close(1011, "Socket error"); } catch {} }); }
}

export default {
  async scheduled(controller, env, ctx) {
    await env.DB.prepare("DELETE FROM messages WHERE expires_at IS NOT NULL AND expires_at <= ?").bind(new Date().toISOString()).run();
    await env.DB.prepare("DELETE FROM security_rate_limits WHERE window_started_at < ?").bind(Date.now() - 48 * 60 * 60 * 1000).run();
    await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(new Date().toISOString()).run();
  },
  async fetch(request, env, ctx) {
    const origin = request.headers.get("origin");
    const origins = allowedOrigins(env);
    // Allow this project's Cloudflare Pages preview deployments while keeping
    // the hostname boundary strict. Production/custom origins remain explicit.
    const isOntorsPagesPreview = /^https:\/\/[a-z0-9-]+\.ontors-messenger\.pages\.dev$/i.test(origin || "");
    if (origin && !origins.includes(origin) && !isOntorsPagesPreview) {
      return json({ error: "Origin not allowed." }, 403);
    }
    const cors = origin ? corsHeaders(origin) : {};
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method)) return json({ error: "Method not allowed." }, 405, cors);

    // Cookie-authenticated state changes must come from a trusted browser origin.
    // This blocks cross-site form/fetch CSRF while leaving bearer-token guest
    // flows and non-browser API clients unaffected when they do not use cookies.
    const hasSessionCookie = Boolean(cookieValue(request, SESSION_COOKIE));
    const isStateChangingMethod = ["POST", "PATCH", "DELETE"].includes(request.method);
    if (hasSessionCookie && isStateChangingMethod &&
        (!origin || (!origins.includes(origin) && !isOntorsPagesPreview))) {
      return json({ error: "A trusted origin is required for this request." }, 403, cors);
    }
    try {
      const rateLimitResponse = await enforceAuthRateLimit(request, env);
      if (rateLimitResponse) {
        const headers = new Headers(rateLimitResponse.headers);
        for (const [key, value] of Object.entries(cors)) headers.set(key, value);
        return new Response(rateLimitResponse.body, { status: rateLimitResponse.status, headers });
      }
      const response = await handle(request, env, ctx);
      if (response.webSocket) return response;
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      headers.set("x-content-type-options", "nosniff");
      headers.set("referrer-policy", "strict-origin-when-cross-origin");
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      // Keep the client response generic, but log the server-side cause for diagnosis.
      console.error("[ONTORS API] Unhandled request error", {
        method: request.method,
        path: new URL(request.url).pathname,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      return json({ error: "Something went wrong. Please try again." }, 500, cors);
    }
  },
};
