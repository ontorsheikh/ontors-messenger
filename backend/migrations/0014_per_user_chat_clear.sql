-- Preserve deleted conversation history for the other participant while hiding
-- messages sent before a user's own clear/delete action.
ALTER TABLE conversation_user_settings ADD COLUMN cleared_at TEXT;
