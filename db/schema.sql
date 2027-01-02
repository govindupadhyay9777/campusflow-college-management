-- CampusFlow production database foundation (PostgreSQL)
-- Run only on a controlled database after reviewing migrations.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE campus_role AS ENUM ('student','teacher','admin');
CREATE TYPE student_status AS ENUM ('active','inactive','graduated');
CREATE TYPE class_status AS ENUM ('draft','finalized','cancelled');
CREATE TYPE attendance_status AS ENUM ('present','absent');
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL UNIQUE,
 password_hash text NOT NULL,
 role campus_role NOT NULL,
 display_name text NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT normalized_email CHECK (email = lower(trim(email))),
 CONSTRAINT display_name_nonempty CHECK (length(trim(display_name)) BETWEEN 2 AND 160)
);
CREATE TABLE departments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL UNIQUE);
CREATE TABLE courses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), department_id uuid NOT NULL REFERENCES departments(id), code text NOT NULL UNIQUE, name text NOT NULL);
CREATE TABLE academic_years (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), label text NOT NULL UNIQUE, starts_on date NOT NULL, ends_on date NOT NULL, CHECK (ends_on>starts_on));
CREATE TABLE semesters (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES courses(id), academic_year_id uuid NOT NULL REFERENCES academic_years(id), number smallint NOT NULL CHECK(number BETWEEN 1 AND 12), UNIQUE(course_id,academic_year_id,number));
CREATE TABLE class_sections (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), semester_id uuid NOT NULL REFERENCES semesters(id), label text NOT NULL, UNIQUE(semester_id,label));
CREATE TABLE subjects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES courses(id), code text NOT NULL, name text NOT NULL, UNIQUE(course_id,code));
CREATE TABLE students (user_id uuid PRIMARY KEY REFERENCES users(id), enrollment_number text NOT NULL UNIQUE, course_id uuid NOT NULL REFERENCES courses(id), status student_status NOT NULL DEFAULT 'active');
CREATE TABLE teachers (user_id uuid PRIMARY KEY REFERENCES users(id), department_id uuid NOT NULL REFERENCES departments(id), employee_number text NOT NULL UNIQUE);
CREATE TABLE enrollments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES students(user_id), section_id uuid NOT NULL REFERENCES class_sections(id), enrolled_at timestamptz NOT NULL DEFAULT now(), withdrawn_at timestamptz, UNIQUE(student_id,section_id));
CREATE TABLE teacher_assignments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), teacher_id uuid NOT NULL REFERENCES teachers(user_id), section_id uuid NOT NULL REFERENCES class_sections(id), subject_id uuid NOT NULL REFERENCES subjects(id), UNIQUE(teacher_id,section_id,subject_id));
CREATE TABLE class_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), section_id uuid NOT NULL REFERENCES class_sections(id), subject_id uuid NOT NULL REFERENCES subjects(id), teacher_id uuid NOT NULL REFERENCES teachers(user_id), starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, status class_status NOT NULL DEFAULT 'draft', finalized_at timestamptz, CHECK (ends_at>starts_at), CHECK (status<>'finalized' OR finalized_at IS NOT NULL), UNIQUE(section_id,subject_id,starts_at));
CREATE TABLE attendance_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES class_sessions(id), student_id uuid NOT NULL REFERENCES students(user_id), status attendance_status NOT NULL, updated_by uuid NOT NULL REFERENCES users(id), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(session_id,student_id));
CREATE TABLE audit_logs (id bigserial PRIMARY KEY, actor_id uuid REFERENCES users(id), action text NOT NULL, entity_type text NOT NULL, entity_id text NOT NULL, before_data jsonb, after_data jsonb, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, token_hash text NOT NULL UNIQUE, csrf_hash text NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE password_reset_tokens (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, used_at timestamptz);
CREATE INDEX idx_enrollments_section ON enrollments(section_id) WHERE withdrawn_at IS NULL;
CREATE INDEX idx_teacher_assignments ON teacher_assignments(teacher_id,section_id,subject_id);
CREATE INDEX idx_class_sessions_time ON class_sessions(section_id,starts_at);
CREATE INDEX idx_attendance_student ON attendance_records(student_id,session_id);
CREATE INDEX idx_sessions_user_exp ON sessions(user_id,expires_at);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type,entity_id,created_at DESC);
-- Authorization must be enforced in the backend on every query; SQL constraints alone are insufficient.
