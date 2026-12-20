ALTER TABLE messages ADD COLUMN seen_by_user_id TEXT REFERENCES users(id);
