CREATE TABLE IF NOT EXISTS auth_login_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('login_success', 'login_failed', 'login_unverified')),
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_login_logs_user_created
ON auth_login_logs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_auth_login_logs_ip_created
ON auth_login_logs(ip_address, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_auth_login_logs_created
ON auth_login_logs(created_at);
