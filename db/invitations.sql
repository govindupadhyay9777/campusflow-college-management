-- Run after schema.sql.
CREATE TABLE IF NOT EXISTS invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 token_hash text NOT NULL UNIQUE,
 email text NOT NULL,
 role campus_role NOT NULL,
 course_id uuid REFERENCES courses(id),
 department_id uuid REFERENCES departments(id),
 created_by uuid NOT NULL REFERENCES users(id),
 expires_at timestamptz NOT NULL,
 used_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (email=lower(trim(email))),
 CHECK (role IN ('student','teacher')),
 CHECK ((role='student' AND course_id IS NOT NULL) OR (role='teacher' AND department_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_invite_pending ON invitations(email,expires_at) WHERE used_at IS NULL;
