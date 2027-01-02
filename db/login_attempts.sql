-- Run after db/schema.sql.
CREATE TABLE IF NOT EXISTS login_attempts (
 id bigserial PRIMARY KEY,
 email text NOT NULL,
 successful boolean NOT NULL DEFAULT false,
 attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_rate ON login_attempts(email,attempted_at DESC) WHERE successful=false;
-- Schedule regular deletion of attempts older than the retention period.
