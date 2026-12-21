PRAGMA foreign_keys = ON;

-- One permanent registry row per unordered pair of users.
CREATE TABLE IF NOT EXISTS direct_conversation_pairs (
  pair_key TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL UNIQUE REFERENCES conversations(id) ON DELETE CASCADE
);

-- Keep the oldest direct conversation ID as the canonical ID for each pair.
CREATE TEMP TABLE _direct_chat_merge_map AS
WITH direct_pairs AS (
  SELECT c.id,
         MIN(cm.user_id) AS user_a,
         MAX(cm.user_id) AS user_b,
         c.created_at
  FROM conversations c
  JOIN conversation_members cm ON cm.conversation_id = c.id
  WHERE c.is_group = 0
  GROUP BY c.id
  HAVING COUNT(*) = 2
),
ranked AS (
  SELECT id,
         FIRST_VALUE(id) OVER (PARTITION BY user_a, user_b ORDER BY created_at, id) AS canonical_id,
         ROW_NUMBER() OVER (PARTITION BY user_a, user_b ORDER BY created_at, id) AS row_num
  FROM direct_pairs
)
SELECT id AS duplicate_id, canonical_id
FROM ranked
WHERE row_num > 1;

-- Move every conversation-owned record before deleting duplicate containers.
UPDATE messages
SET conversation_id = (SELECT canonical_id FROM _direct_chat_merge_map WHERE duplicate_id = messages.conversation_id)
WHERE conversation_id IN (SELECT duplicate_id FROM _direct_chat_merge_map);

UPDATE guest_messages
SET conversation_id = (SELECT canonical_id FROM _direct_chat_merge_map WHERE duplicate_id = guest_messages.conversation_id)
WHERE conversation_id IN (SELECT duplicate_id FROM _direct_chat_merge_map);

UPDATE guest_invites
SET conversation_id = (SELECT canonical_id FROM _direct_chat_merge_map WHERE duplicate_id = guest_invites.conversation_id)
WHERE conversation_id IN (SELECT duplicate_id FROM _direct_chat_merge_map);

UPDATE guest_sessions
SET conversation_id = (SELECT canonical_id FROM _direct_chat_merge_map WHERE duplicate_id = guest_sessions.conversation_id)
WHERE conversation_id IN (SELECT duplicate_id FROM _direct_chat_merge_map);

-- Preserve the strongest per-user settings across merged records.
WITH all_conversations AS (
  SELECT canonical_id, canonical_id AS source_id FROM _direct_chat_merge_map
  UNION ALL
  SELECT canonical_id, duplicate_id AS source_id FROM _direct_chat_merge_map
)
INSERT INTO conversation_user_settings
  (conversation_id, user_id, archived_at, restricted_at, deleted_at, secret_enabled, cleared_at)
SELECT ac.canonical_id, s.user_id, MAX(s.archived_at), MAX(s.restricted_at),
       MAX(s.deleted_at), MAX(s.secret_enabled), MAX(s.cleared_at)
FROM all_conversations ac
JOIN conversation_user_settings s ON s.conversation_id = ac.source_id
WHERE 1
GROUP BY ac.canonical_id, s.user_id
ON CONFLICT(conversation_id, user_id) DO UPDATE SET
  archived_at = MAX(COALESCE(conversation_user_settings.archived_at, ''), COALESCE(excluded.archived_at, '')),
  restricted_at = MAX(COALESCE(conversation_user_settings.restricted_at, ''), COALESCE(excluded.restricted_at, '')),
  deleted_at = MAX(COALESCE(conversation_user_settings.deleted_at, ''), COALESCE(excluded.deleted_at, '')),
  secret_enabled = MAX(conversation_user_settings.secret_enabled, excluded.secret_enabled),
  cleared_at = MAX(COALESCE(conversation_user_settings.cleared_at, ''), COALESCE(excluded.cleared_at, ''));

DELETE FROM conversation_user_settings
WHERE conversation_id IN (SELECT duplicate_id FROM _direct_chat_merge_map);

DELETE FROM conversations
WHERE id IN (SELECT duplicate_id FROM _direct_chat_merge_map);

DROP TABLE _direct_chat_merge_map;

-- Seed the unique pair registry from the now-deduplicated direct chats.
INSERT OR IGNORE INTO direct_conversation_pairs (pair_key, conversation_id)
SELECT MIN(cm.user_id) || ':' || MAX(cm.user_id), c.id
FROM conversations c
JOIN conversation_members cm ON cm.conversation_id = c.id
WHERE c.is_group = 0
GROUP BY c.id
HAVING COUNT(*) = 2;
