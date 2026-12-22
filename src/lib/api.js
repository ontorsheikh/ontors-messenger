const API_BASE = (import.meta.env.PROD ? window.location.origin : (import.meta.env.VITE_API_BASE_URL || "http://localhost:8787")).replace(/\/$/, "");
const SOCKET_BASE = (API_BASE || window.location.origin).replace(/^http/, "ws");
const PASSWORD_ITERATIONS = 310000;

function toBase64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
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

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, { ...options, credentials: "include", headers: { "content-type": "application/json", ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not connect to the server.");
  return data;
}

export const api = {
  me: () => request("/api/auth/me", { method: "GET" }),
  callIceServers: () => request("/api/call/ice-servers", { method: "GET" }),
  notificationPreferences: () => request("/api/notifications/preferences", { method: "GET" }),
  saveNotificationPreferences: (preferences) => request("/api/notifications/preferences", { method: "PATCH", body: JSON.stringify({ preferences }) }),
  pushPublicKey: () => request("/api/notifications/push-public-key", { method: "GET" }),
  savePushSubscription: (subscription) => request("/api/notifications/subscriptions", { method: "POST", body: JSON.stringify(subscription) }),
  removePushSubscription: (endpoint) => request("/api/notifications/subscriptions", { method: "DELETE", body: JSON.stringify({ endpoint }) }),
  uploadProfilePhoto: async (file) => { const form = new FormData(); form.append("file", file); const response = await fetch(`${API_BASE}/api/profile/photo`, { method: "POST", credentials: "include", body: form }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not upload profile photo."); return data; },
  uploadChatMedia: (conversationId, file, onProgress, signal) => new Promise((resolve, reject) => { const form = new FormData(); form.append("file", file); const xhr = new XMLHttpRequest(); xhr.open("POST", `${API_BASE}/api/conversations/${conversationId}/media`); xhr.withCredentials = true; const abort = () => xhr.abort(); if (signal?.aborted) { reject(new DOMException("Media upload was cancelled.", "AbortError")); return; } signal?.addEventListener("abort", abort, { once: true }); const cleanup = () => signal?.removeEventListener("abort", abort); xhr.upload.onprogress = event => { if (event.lengthComputable && typeof onProgress === "function") onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100))); }; xhr.onload = () => { cleanup(); let data = {}; try { data = JSON.parse(xhr.responseText || "{}"); } catch {} if (xhr.status < 200 || xhr.status >= 300) { reject(new Error(data.error || "Could not upload media.")); return; } if (typeof onProgress === "function") onProgress(100); resolve(data.media); }; xhr.onerror = () => { cleanup(); reject(new Error("Network error while uploading media. Please try again.")); }; xhr.onabort = () => { cleanup(); reject(new DOMException("Media upload was cancelled.", "AbortError")); }; xhr.send(form); }),
  login: async (email, password) => {
    const { salt } = await request("/api/auth/password-salt", { method: "POST", body: JSON.stringify({ email }) });
    const passwordHash = await derivePassword(password, fromBase64(salt));
    return request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, passwordHash }) });
  },
  register: async (displayName, email, phone, password) => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordHash = await derivePassword(password, salt);
    return request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ displayName, email, phone, passwordHash, passwordSalt: toBase64(salt) }),
    });
  },
  verifyEmail: (email, code) => request("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ email, code }) }),
  resendVerification: (email) => request("/api/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) }),
  requestPasswordReset: (email) => request("/api/auth/password-reset/request", { method: "POST", body: JSON.stringify({ email }) }),
  confirmPasswordReset: (email, code, passwordHash, passwordSalt) => request("/api/auth/password-reset/confirm", { method: "POST", body: JSON.stringify({ email, code, passwordHash, passwordSalt }) }),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  searchUsers: (query) => request(`/api/users/search?q=${encodeURIComponent(query)}`, { method: "GET" }),
  supportOverview: () => request("/api/support", { method: "GET" }),
  createSupportConversation: () => request("/api/support", { method: "POST", body: "{}" }),
  supportMessages: (id) => request(`/api/support/${id}/messages`, { method: "GET" }),
  supportLiveUrl: (id) => `${SOCKET_BASE}/api/support/${id}/live`,
  sendSupportMessage: (id, body) => request(`/api/support/${id}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
  updateSupportStatus: (id, status) => request(`/api/support/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  conversations: () => request("/api/conversations", { method: "GET" }),
  createConversation: (participantIds, title = "", isGroup = false) => request("/api/conversations", { method: "POST", body: JSON.stringify({ participantIds, title, isGroup }) }),
  groupMembers: (conversationId) => request(`/api/conversations/${conversationId}/members`, { method: "GET" }),
  addGroupMembers: (conversationId, userIds) => request(`/api/conversations/${conversationId}/members/add`, { method: "POST", body: JSON.stringify({ userIds }) }),
  groupMemberRequests: (conversationId) => request(`/api/conversations/${conversationId}/member-requests`, { method: "GET" }),
  reviewGroupMemberRequest: (conversationId, requestId, action) => request(`/api/conversations/${conversationId}/member-requests/${requestId}`, { method: "POST", body: JSON.stringify({ action }) }),
  updateGroup: (conversationId, title) => request(`/api/conversations/${conversationId}`, { method: "PATCH", body: JSON.stringify({ title }) }),
  updateGroupMemberAddPolicy: (conversationId, memberAddPolicy) => request(`/api/conversations/${conversationId}`, { method: "PATCH", body: JSON.stringify({ memberAddPolicy }) }),
  uploadGroupPhoto: async (conversationId, file) => { const form = new FormData(); form.append("file", file); const response = await fetch(`${API_BASE}/api/conversations/${conversationId}/photo`, { method: "POST", credentials: "include", body: form }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not upload group photo."); return data; },
  removeGroupMember: (conversationId, userId) => fetch(`${API_BASE}/api/conversations/${conversationId}/members/${userId}`, { method: "DELETE", credentials: "include" }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not remove member."); return data; }),
  setGroupMemberRole: (conversationId, userId, role) => request(`/api/conversations/${conversationId}/members/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
  messages: (conversationId) => request(`/api/conversations/${conversationId}/messages`, { method: "GET" }),
  liveUrl: (conversationId) => `${SOCKET_BASE}/api/conversations/${conversationId}/live`,
  presenceLiveUrl: () => `${SOCKET_BASE}/api/presence/live`,
  sendMessage: (conversationId, body, replyToId = null) => request(`/api/conversations/${conversationId}/messages`, { method: "POST", body: JSON.stringify({ body, replyToId }) }),
  updateConversationSettings: (id, settings) => request(`/api/conversations/${id}/settings`, { method: "PATCH", body: JSON.stringify(settings) }),
  blockUser: (id) => request(`/api/users/${id}/block`, { method: "POST", body: "{}" }),
  unblockUser: (id) => fetch(`${API_BASE}/api/users/${id}/block`, { method: "DELETE", credentials: "include" }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not unblock user."); return data; }),
  markMessageSeen: (conversationId, messageId) => request(`/api/conversations/${conversationId}/messages/${messageId}/seen`, { method: "POST", body: "{}" }),
  deleteMessage: (conversationId, messageId, forEveryone = false) => fetch(`${API_BASE}/api/conversations/${conversationId}/messages/${messageId}`, { method: "DELETE", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ forEveryone }) }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not delete message."); return data; }),
  editMessage: (conversationId, messageId, body) => request(`/api/conversations/${conversationId}/messages/${messageId}`, { method: "PATCH", body: JSON.stringify({ body }) }),
  reactToMessage: (conversationId, messageId, emoji) => request(`/api/conversations/${conversationId}/messages/${messageId}/reactions`, { method: "POST", body: JSON.stringify({ emoji }) }),
  deleteChat: (id) => fetch(`${API_BASE}/api/conversations/${id}/delete-chat`, { method: "DELETE", credentials: "include" }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not delete chat."); return data; }),
  createGuestInvite: (type, conversationId, expiresHours) => request("/api/guest/invites", { method: "POST", body: JSON.stringify({ type, conversationId, expiresHours }) }),
  guestInvites: () => request("/api/guest/invites", { method: "GET" }),
  revokeGuestInvite: (inviteId) => fetch(`${API_BASE}/api/guest/invites/${inviteId}`, { method: "DELETE", credentials: "include" }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not revoke invite."); return data; }),
  joinGuest: (token, displayName) => request("/api/guest/join", { method: "POST", body: JSON.stringify({ token, displayName }) }),
  guestMessages: (roomId, guestToken) => fetch(`${API_BASE}/api/guest/rooms/${roomId}/messages`, { headers: { authorization: `Bearer ${guestToken}` } }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not load messages."); return data; }),
  guestSendMessage: (roomId, guestToken, body) => fetch(`${API_BASE}/api/guest/rooms/${roomId}/messages`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${guestToken}` }, body: JSON.stringify({ body }) }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not send message."); return data; }),
  guestLiveUrl: (roomId, guestToken) => `${SOCKET_BASE}/api/conversations/${roomId}/live?guestToken=${encodeURIComponent(guestToken)}`,
};
