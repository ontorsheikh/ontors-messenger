ALTER TABLE conversation_members
ADD COLUMN role TEXT NOT NULL DEFAULT 'member'
CHECK (role IN ('admin', 'member'));

UPDATE conversation_members
SET role = 'admin'
WHERE EXISTS (
  SELECT 1 FROM conversations c
  WHERE c.id = conversation_members.conversation_id
    AND c.created_by = conversation_members.user_id
    AND c.is_group = 1
);
