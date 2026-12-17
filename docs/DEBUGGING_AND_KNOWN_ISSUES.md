# Debugging and Known Issues

> **Status:** Active  
> **Last Updated:** 2026-12-16

---

## 1. Active Known Issues
*No known issues recorded yet.*

| ISSUE-001 | Windows Shell / Workspace Path | Workspace folder name contains `&` (`Online Learning & Course Recommendation Platform`), causing `cmd.exe /d /s /c` and `node_modules/.bin/*.cmd` shims (`npx`, `npm rebuild`, default `.bin` scripts) to split the path at `&`. | Low (Mitigated) | Package scripts in `client/package.json` and `server/package.json` now invoke `node ./node_modules/...` directly; for ad-hoc CLI tools, invoke `node` directly from PowerShell rather than `.cmd` shims. |
| LIMIT-001 | Frontend Remaining Mock Views | `CoursesPage`, `CourseDetailsPage`, `ManageCoursesPage`, `ManageCourseFormPage`, `MyCoursesPage`, and `RecommendationsPage` now use live backend APIs, while `HomePage` (linking to mock `course-*` IDs), `DashboardPage`, `ProgressPage`, and `AdminDashboardPage` still use static frontend mock data (`client/src/constants/mockData.js`). | Expected (Phases 9–10 Scope) | `seed-catalog.ps1` now provides initial DB seeding; remaining mock pages will be migrated in follow-up tasks / Phases 9–10. |
| LIMIT-002 | Phase 3/4 Backend Scope | `GET /api/health` confirms Express API process availability only; auth/course/enrollment/recommendation/progress APIs remain deferred to Phases 5–9. (MongoDB Atlas live connection to `online_learning_platform` is now verified and resolved.) | Expected (Phase 4 Scope) | Feature endpoints will be added in Phases 5–9. |
| LIMIT-003 | Single-Instance Login Throttle | `server/middleware/loginThrottle.js` stores failed-login counters in-memory (`Map`), which is suitable for single-instance deployment only; multi-instance production requires a shared store such as Redis. | Deployment Constraint | Provision Redis-backed store before horizontal scaling. |
| LIMIT-004 | Terms & Privacy Policy Text | Registration enforces explicit `acceptedTerms` consent and stores `termsAcceptedAt` + `policyVersion`, but legal policy text/pages are not yet authored. | Content Pending | Add finalized Terms of Service and Privacy Policy documents before public launch. |
| LIMIT-005 | Production Cookie & Email Follow-Ups | Cross-origin Vercel/Render HTTPS cookie behavior (`SameSite=None; Secure=true`) and email-provider setup for verification/password recovery are not yet tested in production deployment. | Deployment / Deferred | Verify in Phase 12 deployment and configure email provider before adding recovery flows. |
| LIMIT-006 | Unverified Manual Course Lifecycle & Second-Account Login | Earlier PowerShell manual run returned `INVALID_CREDENTIALS` for an unconfirmed second instructor email (no code defect found in `authService.js`); live manual course CRUD, publish/unpublish, deletion, and cross-instructor checks remain unverified manually (all covered by automated Jest/Supertest `74/74` tests). | Manual Environment | Covered by automated tests; re-verify manually later if desired. |
| LIMIT-007 | Static Catalog Category Slugs & Manual Category ID Input | `CoursesPage.jsx` uses static `CATALOG_CATEGORIES` slug tabs and `ManageCourseFormPage.jsx` requires entering a 24-character MongoDB Category `ObjectId` because no public `GET /api/categories` endpoint is implemented yet. | Low (Phase 6 Tasks 2–3) | Add a public categories endpoint in a future task to populate category dropdowns dynamically. |
| LIMIT-008 | Client-Side Course Enrollment Lookup Pagination | `enrollmentService.findEnrollmentForCourse` scans `GET /api/enrollments` pages (`limit: 50`, bounded to `MAX_LOOKUP_PAGES = 20` with `AbortSignal` checks) to detect existing enrollment for a course because no course-filtered lookup endpoint exists yet. | Low (Mitigated, Phase 7 Task 4) | Acceptable for current academic/portfolio scale; add optional `courseId` filter on `GET /api/enrollments` later if catalog/enrollment volume grows significantly. |
| LIMIT-009 | Recommendation Scope & Profile Preferences | Backend engine, `GET /api/recommendations` (bounded `limit` `1..50`, no pagination), and `RecommendationsPage` integration are complete; `User.js` persists `skillLevel`, `interests`, and `preferredCategories` (no `learningGoals` field), and no frontend profile-editing UI exists yet to update preferences after registration. | Expected (Phase 8 Scope) | Profile preference editing can be added in Phase 10 UI polish if desired. |

---

## 2. Resolved Issues & Debugging Log

### [2026-12-17] — Live MongoDB Atlas Connection Diagnostics
- **Symptom:** `npm run dev:server` failed with `querySrv ECONNREFUSED _mongodb._tcp.jobtrackercluster.uccwkny.mongodb.net`.
- **Stage 1 Finding (DNS SRV):** Windows WiFi IPv4 DNS is `{1.1.1.1, 1.0.0.1}`, but Node.js `v22.23.2` `dns.getServers()` reported `['127.0.0.1']` (no local DNS daemon on port 53). In an isolated diagnostic process with `dns.setServers(['1.1.1.1', '1.0.0.1'])`, `resolveSrv` returned all 3 Atlas shard hosts and `resolveTxt` returned `authSource=admin&replicaSet=atlas-5bv2iy-shard-0`.
- **Stage 2 Finding (TLS / Atlas IP Access List):** With SRV resolution working, both `connectDatabase()` and raw `node:tls` handshake to `ac-r7nu9yw-shard-00-00.uccwkny.mongodb.net:27017` (and `family: 4` IPv4) failed with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` (`SSL alert number 80`) / `MongooseServerSelectionError`. This indicates the current public IP address (dynamic ISP IPv4/IPv6) is not whitelisted in MongoDB Atlas Network Access (or the cluster is paused).
- **Resolution (2026-12-17):** Updated local `server/.env` `MONGODB_URI` pathname to `/online_learning_platform` and set `DNS_SERVERS=1.1.1.1,1.0.0.1`. Re-ran live Atlas verification: SRV/TXT resolution, `connectDatabase()` (`readyState: 1`), database selection (`online_learning_platform`), `admin().ping()` (`{"ok": 1}`), and clean disconnection (`readyState: 0`) all succeeded.

### [2026-12-16] — npm 12 Blocked Install Scripts for `esbuild` and `bcrypt`
- **Symptom:** Initial `npm install` completed with warnings that install scripts for `esbuild@0.25.12`, `esbuild@0.21.5`, and `bcrypt@5.1.1` were blocked by npm 12 `allowScripts` policy; importing `bcrypt` failed with `Cannot find module .../bcrypt_lib.node`.
- **Root Cause:** npm 12 blocks lifecycle install scripts unless explicitly approved in `package.json` (`allowScripts`), and `npm --prefix server rebuild bcrypt` failed under `cmd.exe` because `&` in the workspace folder path split the command string.
- **Resolution:** Approved `esbuild` in `client/package.json` and `bcrypt` in `server/package.json` via `npm install-scripts approve`, rebuilt `esbuild` in `client/`, and executed `node-pre-gyp install --fallback-to-build` directly via Node inside `server/node_modules/bcrypt`. Verified both `vite/6.4.6` and `bcrypt` load cleanly.
