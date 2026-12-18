const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8787").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: { "content-type": "application/json", ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not connect to the server.");
  return data;
}

export const api = {
  me: () => request("/api/auth/me", { method: "GET" }),
  login: (email, password) => request("/api/auth/login", {
    method: "POST", body: JSON.stringify({ email, password }),
  }),
  register: (displayName, email, password) => request("/api/auth/register", {
    method: "POST", body: JSON.stringify({ displayName, email, password }),
  }),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
};
