ALTER TABLE users
  ADD COLUMN avatar_url VARCHAR(255) NULL AFTER avatar_color,
  ADD COLUMN last_seen_at DATETIME NULL AFTER created_at;

CREATE INDEX idx_users_last_seen ON users (last_seen_at);
