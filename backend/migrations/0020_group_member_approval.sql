-- Group member-add permissions and approval queue.
ALTER TABLE conversations ADD COLUMN member_add_policy TEXT NOT NULL DEFAULT 'admin_approval';

CREATE TABLE IF NOT EXISTS group_member_add_requests (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_by TEXT,
  reviewed_at TEXT,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_group_member_add_pending_unique
  ON group_member_add_requests(conversation_id, target_user_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_group_member_add_requests_pending
  ON group_member_add_requests(conversation_id, status, created_at);
