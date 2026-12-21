-- Add a shared group avatar URL; each member sees the same group photo.
ALTER TABLE conversations ADD COLUMN profile_photo_key TEXT;
