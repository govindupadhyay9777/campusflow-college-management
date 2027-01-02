# CampusFlow College Management System

CampusFlow is a responsive college management system for managing student accounts, student records, and daily attendance from one clean dashboard.

## Live demo

Visit the deployed application: [CampusFlow College Management](https://campusflow-college-management.vercel.app)

## Features

- Student registration and login
- Separate teacher and student workspaces
- Teacher-only attendance marking and student management
- Student-only personal attendance history and profile view
- Persistent browser-based demo data using localStorage
- Dashboard with student and attendance metrics
- Searchable student directory with course filters
- Date-based attendance marking
- Mark-all-present workflow
- Attendance reports with follow-up recommendations
- Responsive layouts for desktop, tablet, and mobile
- Accessible focus states and reduced-motion support

## Demo login

```text
Email: student@campusflow.edu
Password: student123
```

Teacher demo:

```text
Email: teacher@campusflow.edu
Password: teacher123
```

## Run locally

This is a static frontend project, so no build step is required.

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173` in your browser.

## Project files

- `index.html` — application shell
- `styles.css` — responsive design system and layouts
- `app.js` — authentication, registration, student records, attendance, and reports

## Production note

This version is a frontend prototype. For production use, replace localStorage authentication with a secure backend, hashed passwords, role-based access, and a database.

## In-progress secure upgrade

Security and attendance improvements are being developed on the [`upgrade/attendance-security-foundation`](https://github.com/govindupadhyay9777/campusflow-college-management/tree/upgrade/attendance-security-foundation) branch. This branch is not yet production ready. See [Upgrade Status](docs/UPGRADE_STATUS.md) on that branch for implemented fixes, database/API scaffolding, validation steps and remaining blockers. The live main-branch site remains an educational browser-only demonstration; never input real student data or reusable passwords.
