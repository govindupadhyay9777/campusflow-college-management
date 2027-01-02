# CampusFlow upgrade status — January 2, 2027

## Branch
`upgrade/attendance-security-foundation`

This is an **incremental migration**, not a production-complete release. The live application on `main` is an educational prototype with browser-stored passwords and records; do not use real credentials or student personal data.

## Changes implemented on this branch
- Attendance now defaults to unmarked rather than present; no attendance record displays as "No records" instead of 100%.
- Correct teacher-only exclusion from student listings and attendance reports.
- Attendance submission rejects future dates and unmarked students; daily totals no longer misclassify missing marks as absent.
- Browser CSV exports for students and attendance reports.
- Warnings for unsaved attendance when navigating away, basic malformed localStorage recovery, browser-demo ID collision improvements.
- PostgreSQL schema with unique constraints and class/session/subject enrollment records.
- Initial serverless health, auth, admin, invitation-registration and attendance APIs.
- Password hashing with Argon2id for API accounts, HttpOnly session cookies, CSRF on mutation routes and scoped attendance read/write enforcement.
- Tests for the new attendance calculation helper and CI syntax checks.

## Important remaining work (blocks production readiness)
1. Provision PostgreSQL and configure encrypted `DATABASE_URL` in Vercel. The existing project currently has no database env configuration.
2. Apply migrations using a secure database migration process in order: `db/schema.sql`, `db/login_attempts.sql`, `db/invitations.sql`. Set up migration tracking and backups before any real data is stored.
3. Connect the **existing frontend** to the new API. It currently still runs on browser-only demo storage and cannot safely be used for real student data.
4. Complete admin/student/teacher CRUD screens and protected workflows, class creation, enrollment, schedules and assignments.
5. Add server-backed subject- and semester-wise reports, PDF exports, audit-backed attendance corrections, CSV import.
6. Implement a secure verified reset-email service and account recovery.
7. Harden auth with distributed IP/account rate limiting, password reset auditing, security headers, and broader attack tests.
8. Conduct real-device accessibility tests, E2E tests, cross-device persistence checks and deployment smoke tests.
9. Consider an account migration **without** importing any demo plaintext passwords.

## Backend endpoint status
- `GET /api/health`: DB connectivity check. Returns 503 when not configured.
- `POST /api/auth?action=login`: approved-user login, creates server-side session and returns a CSRF token.
- `GET /api/auth?action=me`: session identity. Note: CSRF token refresh on page reload is still pending.
- `POST /api/auth?action=logout`: session revocation, needs CSRF header.
- `POST /api/register`: invitation-only teacher/student account creation.
- `GET /api/admin`: admin summary.
- `POST /api/admin`: admin creates one-time expiring user invitation.
- `GET /api/attendance`: student own finalized records or teacher assigned sessions.
- `POST /api/attendance`: teacher-only transactional class attendance finalization.

The API is a **foundation**. Do not call these endpoints fully production tested. They are not connected to the frontend or a live database.

## Configure a staging database
1. Create an isolated managed PostgreSQL database.
2. In Vercel > CampusFlow > Settings > Environment Variables, add `DATABASE_URL` to **Preview** only first.
3. Run database migrations in order and provision the initial admin using:
   `INITIAL_ADMIN_EMAIL=... INITIAL_ADMIN_PASSWORD=... node scripts/provision-admin.mjs`.
   Supply credentials through a secure secrets mechanism; never save them in Git.
4. Remove initial-admin bootstrap secrets after provisioning.
5. Validate API health and role-based authorization from a preview deployment before enabling production data.
6. Keep the existing production URL unchanged until full E2E and security validation passes.

## Testing
- `npm install`
- `npm run check`
- `npm test`

The current test suite is a small starting point, not evidence of comprehensive security or end-to-end correctness.
