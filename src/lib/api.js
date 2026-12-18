const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8787").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, { ...options, credentials: "include", headers: { "content-type": "application/json", ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not connect to the server.");
  return data;
}

export const api = {
  me: () => request("/api/auth/me", { method: "GET" }),
  turnIceServers: () => request("/api/calls/ice-servers", { method: "GET" }),
  login: (email, password) => request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (displayName, email, phone, password) => request("/api/auth/register", { method: "POST", body: JSON.stringify({ displayName, email, phone, password }) }),
  verifyEmail: (email, code) => request("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ email, code }) }),
  resendVerification: (email) => request("/api/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) }),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  searchUsers: (query) => request(`/api/users/search?q=${encodeURIComponent(query)}`, { method: "GET" }),
  conversations: () => request("/api/conversations", { method: "GET" }),
  createConversation: (participantIds, title = "", isGroup = false) => request("/api/conversations", { method: "POST", body: JSON.stringify({ participantIds, title, isGroup }) }),
  groupMembers: (conversationId) => request(`/api/conversations/${conversationId}/members`, { method: "GET" }),
  updateGroup: (conversationId, title) => request(`/api/conversations/${conversationId}`, { method: "PATCH", body: JSON.stringify({ title }) }),
  removeGroupMember: (conversationId, userId) => fetch(`${API_BASE}/api/conversations/${conversationId}/members/${userId}`, { method: "DELETE", credentials: "include" }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not remove member."); return data; }),
  setGroupMemberRole: (conversationId, userId, role) => request(`/api/conversations/${conversationId}/members/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
  messages: (conversationId) => request(`/api/conversations/${conversationId}/messages`, { method: "GET" }),
  sendMessage: (conversationId, body) => request(`/api/conversations/${conversationId}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
  createGuestInvite: (type, conversationId, expiresHours) => request("/api/guest/invites", { method: "POST", body: JSON.stringify({ type, conversationId, expiresHours }) }),
  guestInvites: () => request("/api/guest/invites", { method: "GET" }),
  revokeGuestInvite: (inviteId) => fetch(`${API_BASE}/api/guest/invites/${inviteId}`, { method: "DELETE", credentials: "include" }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not revoke invite."); return data; }),
  joinGuest: (token, displayName) => request("/api/guest/join", { method: "POST", body: JSON.stringify({ token, displayName }) }),
  guestMessages: (roomId, guestToken) => fetch(`${API_BASE}/api/guest/rooms/${roomId}/messages`, { headers: { authorization: `Bearer ${guestToken}` } }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not load messages."); return data; }),
  guestSendMessage: (roomId, guestToken, body) => fetch(`${API_BASE}/api/guest/rooms/${roomId}/messages`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${guestToken}` }, body: JSON.stringify({ body }) }).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Could not send message."); return data; }),
  guestLiveUrl: (roomId, guestToken) => `${API_BASE.replace(/^http/, "ws")}/api/conversations/${roomId}/live?guestToken=${encodeURIComponent(guestToken)}`,
};
