# Debugging and Known Issues

> **Status:** Active  
> **Last Updated:** 2026-12-18

---

## 1. Active Known Issues
*No known issues recorded yet.*

| ISSUE-001 | Windows Shell / Workspace Path | Workspace folder name contains `&` (`Online Learning & Course Recommendation Platform`), causing `cmd.exe /d /s /c` and `node_modules/.bin/*.cmd` shims (`npx`, `npm rebuild`, default `.bin` scripts) to split the path at `&`. | Low (Mitigated) | Package scripts in `client/package.json` and `server/package.json` now invoke `node ./node_modules/...` directly; for ad-hoc CLI tools, invoke `node` directly from PowerShell rather than `.cmd` shims. |
| LIMIT-001 | Frontend Mock Data Retired; Deferred Admin Analytics | All public, student, instructor, and admin views (`HomePage`, `CoursesPage`, `CourseDetailsPage`, `ManageCoursesPage`, `ManageCourseFormPage`, `MyCoursesPage`, `RecommendationsPage`, `ProgressPage`, `DashboardPage`, and `AdminDashboardPage`) now consume live backend APIs. `AdminDashboardPage` displays live course/category metrics while user, enrollment, and revenue totals remain unavailable without dedicated admin analytics endpoints. | Resolved (Frontend) / Deferred (Analytics API) | No mock views remain; dedicated admin analytics endpoints may be added in future scope if required. |
| LIMIT-002 | Pending Phase 9–10 Backend Scope | `GET /api/health`, `/api/auth`, `/api/courses`, `/api/categories`, `/api/enrollments`, `/api/recommendations`, and `/api/progress` are implemented; Admin analytics & review APIs (Phase 10+) remain deferred. (MongoDB Atlas live connection to `online_learning_platform` is verified.) | Expected (Phase 10+ Scope) | Remaining feature endpoints will be added in Phase 10+. |
| LIMIT-003 | Single-Instance Login Throttle | `server/middleware/loginThrottle.js` stores failed-login counters in-memory (`Map`), which is suitable for single-instance deployment only; multi-instance production requires a shared store such as Redis. | Deployment Constraint | Provision Redis-backed store before horizontal scaling. |
| LIMIT-004 | Terms & Privacy Policy Text | Registration enforces explicit `acceptedTerms` consent and stores `termsAcceptedAt` + `policyVersion`, but legal policy text/pages are not yet authored. | Content Pending | Add finalized Terms of Service and Privacy Policy documents before public launch. |
| LIMIT-005 | Production Cookie & Email Follow-Ups | Cross-origin Vercel/Render HTTPS cookie behavior (`SameSite=None; Secure=true`) and email-provider setup for verification/password recovery are not yet tested in production deployment. | Deployment / Deferred | Verify in Phase 12 deployment and configure email provider before adding recovery flows. |
| LIMIT-006 | Unverified Manual Course Lifecycle & Second-Account Login | Earlier PowerShell manual run returned `INVALID_CREDENTIALS` for an unconfirmed second instructor email (no code defect found in `authService.js`); live manual course CRUD, publish/unpublish, deletion, and cross-instructor checks remain unverified manually (all covered by automated Jest/Supertest `74/74` tests). | Manual Environment | Covered by automated tests; re-verify manually later if desired. |
| LIMIT-007 | Static Catalog Category Slugs & Manual Category ID Input | Previously required static `CATALOG_CATEGORIES` and manual Category `ObjectId` entry. | Resolved (Data Readiness Task 2) | `GET /api/categories`, `CoursesPage.jsx` live tabs, and `ManageCourseFormPage.jsx` dropdown now load active categories from MongoDB. |
| LIMIT-008 | Client-Side Course Enrollment Lookup Pagination | `enrollmentService.findEnrollmentForCourse` scans `GET /api/enrollments` pages (`limit: 50`, bounded to `MAX_LOOKUP_PAGES = 20` with `AbortSignal` checks) to detect existing enrollment for a course because no course-filtered lookup endpoint exists yet. | Low (Mitigated, Phase 7 Task 4) | Acceptable for current academic/portfolio scale; add optional `courseId` filter on `GET /api/enrollments` later if catalog/enrollment volume grows significantly. |
| LIMIT-009 | Recommendation Scope & Profile Preferences | Backend engine, `GET /api/recommendations` (bounded `limit` `1..50`, no pagination), and `RecommendationsPage` integration are complete; `User.js` persists `skillLevel`, `interests`, and `preferredCategories` (no `learningGoals` field), and no frontend profile-editing UI exists yet to update preferences after registration. | Expected (Phase 8 Scope) | Profile preference editing can be added in Phase 10 UI polish if desired. |
| LIMIT-010 | Non-Transactional Progress & Enrollment Synchronization | `completeLessonService` updates `Progress` via atomic `$addToSet` upsert and then synchronizes `Enrollment` in a separate write rather than a multi-document MongoDB transaction so the service works in both Atlas replica sets and standalone/mocked environments. In an extreme mid-request process crash between the two writes, `Enrollment.progressPercentage` could lag until the next completion or reconciliation. | Low (Mitigated, Phase 9 Task 1) | Acceptable for current academic/portfolio scale; wrap both writes in a Mongoose `ClientSession` transaction if strict multi-document atomicity is required in replica-set production. |

---

## 2. Resolved Issues & Debugging Log

### [2026-12-18] — Phase 11 User Manual Verification Recorded (Closure Amendment)
- **Outcome:** User confirmed 11/11 Phase 11 browser, DevTools, responsive (`375x812` / `320x700` & desktop), and keyboard checks passed, including verification that the `Sidebar.jsx` non-student `Progress` fix works in-browser. Basic screen-reader inspection is recorded as **Not performed — screen-reader software unavailable** (not passed or failed). Phase 12 production HTTPS cookie and untrusted-origin CORS checks remain deferred (`LIMIT-005`).

### [2026-12-18] — Phase 11 Task 5 Defect Consolidation Review
- **Outcome:** Consolidated review of Phase 11 Tasks 1–4 confirmed zero unresolved application defects (`Sidebar.jsx` non-student `Progress` link fix from Task 2 remains the sole Phase 11 code fix). Existing documented constraints `LIMIT-001` through `LIMIT-010` remain accurate, with user-owned browser verification and Phase 12 HTTPS/CORS deployment checks clearly separated from automated suites (`17/17` backend / `152` tests; `15/15` frontend / `89` tests).

### [2026-12-18] — End-to-End Workflow & Edge-Case Verification (Phase 11 Task 4)
- **Scope & Outcome:** Verified Guest, Student, Instructor, Admin, Cross-Role/Session, and Data-Integrity workflows across `server/tests/workflowIntegration.test.js` (`3/3`) and `client/src/tests/workflowEdgeCases.test.jsx` (`3/3`), bringing totals to `17/17` backend suites (`152/152` tests) and `15/15` frontend files (`89/89` tests). Zero new defects found; `LIMIT-010` sequential-write recovery and `LIMIT-001`–`LIMIT-009` remain accurately documented.

### [2026-12-18] — Backend Security Audit (Phase 11 Task 3)
- **Scope & Outcome:** Audited authentication, CSRF, RBAC/ownership, input validation/NoSQL injection resistance, login throttling, Helmet/CORS, error handling, and `env.js` fail-safes. Zero production security defects were discovered; `7` regression tests were added in `server/tests/securityAudit.test.js` (`16/16` suites, `149/149` tests passing).
- **Documented Constraints Confirmed:** Single-instance in-memory login throttle (`LIMIT-003`) and production HTTPS cookie verification (`LIMIT-005`) remain accurately tracked for Phase 12 / production deployment.

### [2026-12-18] — Sidebar Non-Student `Progress` Link Defect (Phase 11 Task 2)
- **Symptom:** Instructors and admins saw a `Progress` navigation link in `client/src/components/layout/Sidebar.jsx`, even though `ROUTES.PROGRESS` is restricted to `allowedRoles={['student']}` in `AppRouter.jsx` and leads to `Access Denied` for non-students.
- **Root Cause:** `Sidebar.jsx` filtered `STUDENT_LINKS` to exclude `ROUTES.MY_COURSES` and `ROUTES.RECOMMENDATIONS` for non-students, omitting `ROUTES.PROGRESS`.
- **Resolution:** Updated `Sidebar.jsx` filter to `item.to === ROUTES.DASHBOARD || user?.role === 'student'` and verified with regression tests in `client/src/tests/apiAndNavigation.test.jsx`.

### [2026-12-17] — Live MongoDB Atlas Connection Diagnostics
- **Symptom:** `npm run dev:server` failed with `querySrv ECONNREFUSED _mongodb._tcp.jobtrackercluster.uccwkny.mongodb.net`.
- **Stage 1 Finding (DNS SRV):** Windows WiFi IPv4 DNS is `{1.1.1.1, 1.0.0.1}`, but Node.js `v22.23.2` `dns.getServers()` reported `['127.0.0.1']` (no local DNS daemon on port 53). In an isolated diagnostic process with `dns.setServers(['1.1.1.1', '1.0.0.1'])`, `resolveSrv` returned all 3 Atlas shard hosts and `resolveTxt` returned `authSource=admin&replicaSet=atlas-5bv2iy-shard-0`.
- **Stage 2 Finding (TLS / Atlas IP Access List):** With SRV resolution working, both `connectDatabase()` and raw `node:tls` handshake to `ac-r7nu9yw-shard-00-00.uccwkny.mongodb.net:27017` (and `family: 4` IPv4) failed with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` (`SSL alert number 80`) / `MongooseServerSelectionError`. This indicates the current public IP address (dynamic ISP IPv4/IPv6) is not whitelisted in MongoDB Atlas Network Access (or the cluster is paused).
- **Resolution (2026-12-17):** Updated local `server/.env` `MONGODB_URI` pathname to `/online_learning_platform` and set `DNS_SERVERS=1.1.1.1,1.0.0.1`. Re-ran live Atlas verification: SRV/TXT resolution, `connectDatabase()` (`readyState: 1`), database selection (`online_learning_platform`), `admin().ping()` (`{"ok": 1}`), and clean disconnection (`readyState: 0`) all succeeded.

### [2026-12-16] — npm 12 Blocked Install Scripts for `esbuild` and `bcrypt`
- **Symptom:** Initial `npm install` completed with warnings that install scripts for `esbuild@0.25.12`, `esbuild@0.21.5`, and `bcrypt@5.1.1` were blocked by npm 12 `allowScripts` policy; importing `bcrypt` failed with `Cannot find module .../bcrypt_lib.node`.
- **Root Cause:** npm 12 blocks lifecycle install scripts unless explicitly approved in `package.json` (`allowScripts`), and `npm --prefix server rebuild bcrypt` failed under `cmd.exe` because `&` in the workspace folder path split the command string.
- **Resolution:** Approved `esbuild` in `client/package.json` and `bcrypt` in `server/package.json` via `npm install-scripts approve`, rebuilt `esbuild` in `client/`, and executed `node-pre-gyp install --fallback-to-build` directly via Node inside `server/node_modules/bcrypt`. Verified both `vite/6.4.6` and `bcrypt` load cleanly.
