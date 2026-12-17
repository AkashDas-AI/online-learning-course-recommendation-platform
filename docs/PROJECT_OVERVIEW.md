# Project Overview — Online Learning & Course Recommendation Platform

> **Status:** Phase 12 Closure Handover — Published to GitHub (`AkashDas-AI/online-learning-course-recommendation-platform`), MIT Licensed & CI Verified (Pending Architect Closure Decision)  
> **Last Updated:** 2026-12-18
> **Author:** Akash Das

---

## 1. Purpose
This document serves as the central entry point for the technical documentation of the **Online Learning & Course Recommendation Platform**. All project documentation is maintained exclusively inside the `docs/` folder and updated continuously across all 12 development phases.

---

## 2. Documentation Index

| Document | Description |
| :--- | :--- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System architecture, frontend-backend connectivity, and client-server-database data flow |
| [MODULES_AND_WORKFLOWS.md](./MODULES_AND_WORKFLOWS.md) | Breakdown of frontend/backend modules and how each operates |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | Database schema, entities, relationships, and indexing strategy |
| [API_REFERENCE.md](./API_REFERENCE.md) | REST/API endpoints, payloads, responses, and error handling |
| [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md) | Authentication flows, token/session handling, and role-based access control |
| [RECOMMENDATION_ALGORITHM.md](./RECOMMENDATION_ALGORITHM.md) | Personalized course scoring logic, features, weights, and ranking pipeline |
| [ENROLLMENT_AND_PROGRESS.md](./ENROLLMENT_AND_PROGRESS.md) | Course enrollment lifecycle and lesson/course progress tracking |
| [DEPENDENCIES_AND_CONFIGURATION.md](./DEPENDENCIES_AND_CONFIGURATION.md) | Installed packages, environment variables, and runtime configuration |
| [EXECUTION_LOG.md](./EXECUTION_LOG.md) | Chronological record of development actions, changes, and phase milestones |
| [TESTING_REPORTS.md](./TESTING_REPORTS.md) | Verification results, test suites, and validation reports |
| [DEBUGGING_AND_KNOWN_ISSUES.md](./DEBUGGING_AND_KNOWN_ISSUES.md) | Debugging notes, root-cause analyses, and known issues tracker |

> **Note on Private Study Materials:** Personal interview-preparation guides live under `docs/interview-preparation/` and are excluded from Git tracking via `.gitignore` so they are never uploaded to the public GitHub repository.

---

## 3. Development Phases Tracker

| Phase | Scope / Focus | Status |
| :--- | :--- | :--- |
| Phase 1 | Setup Environment (Project folders, environment configuration, dependencies) | Completed |
| Phase 2 | Frontend Creation (React pages, components, styling, navigation) | Completed |
| Phase 3 | Backend Setup (Express server, routes, controllers, middleware) | Completed |
| Phase 4 | MongoDB Connection (Database configuration and Mongoose models) | Completed |
| Phase 5 | Authentication (Registration, login, JWT, authorization) | Completed |
| Phase 6 | Course Module (Course CRUD, browsing, searching) | Completed |
| Phase 7 | Enrollment Module (Student enrollment and course management) | Completed |
| Phase 8 | Recommendation Logic (Personalized weighted course scoring) | Completed |
| Phase 9 | Progress Tracking (Lesson completion and progress calculation) | Completed |
| Phase 10 | Dashboard and UI Polish (Student dashboard and responsive interface) | Completed |
| Phase 11 | Testing (API, frontend, integration testing) | Completed (Automated + 11 Manual Checks Passed; Screen-Reader Unavailable) |
| Phase 12 | GitHub Upload (Documentation, repository, final presentation) | Closure Handover (Published to GitHub; CI Verified; Pending Architect Closure) |

---

## 4. Documentation Maintenance Rules
- Every newly implemented module, API endpoint, database model, UI component, or configuration change must be reflected in the relevant `docs/` files immediately.
- Execution logs, test reports, and debugging entries are appended as work progresses.
- No application source code or dependencies are documented as active until actually implemented and verified.
