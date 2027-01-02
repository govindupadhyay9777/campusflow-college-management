# Security disclosure and full-stack migration

**CURRENT STATUS: UNSAFE FOR REAL USER ACCOUNTS.** The frontend stores plaintext passwords and attendance data in `localStorage`. Browser-side role checks are not authorization. Do not enter real student records or reusable passwords. A warning is now shown on the login screen.

## Production migration requirements
- Backend: secure API with sessions, CSRF protection and per-request role checks.
- Passwords: Argon2id hashes; no plaintext storage. Reset demo accounts; do not import browser-stored credentials.
- Database: PostgreSQL with migrations and unique constraints (student, class, date).
- Access: teacher permissions scoped to assigned classes; student profile and attendance scoped to self.
- Audit: attendance change history, editor and timestamp, authorized corrections.
- Operational: backups, least-privilege database roles, secure cookies, rate limits, HTTPS, secrets manager.
- Testing: registration, login, logout, unauthorized access, IDOR, duplicates, role escalation and migration.

**This PR is a disclosure and smoke-test foundation. It does not implement a production backend.**
