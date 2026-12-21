PRAGMA foreign_keys = OFF;

CREATE TABLE message_reactions_new (
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (message_id, user_id, emoji)
);

INSERT INTO message_reactions_new (message_id, user_id, emoji, created_at)
SELECT message_id, user_id, emoji, created_at FROM message_reactions;

DROP TABLE message_reactions;
ALTER TABLE message_reactions_new RENAME TO message_reactions;
CREATE INDEX idx_message_reactions_message ON message_reactions(message_id);

PRAGMA foreign_keys = ON;
