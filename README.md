# Online Learning and Course Recommendation Platform

A full-stack MERN web application for online learning, structured course catalog management, student enrollment, lesson-level progress tracking, and deterministic personalized course recommendations. Built as an academic and portfolio engineering project by **Akash Das** (Phases 1 through 11 implemented and verified; public GitHub repository published with MIT license and verified GitHub Actions CI; production cloud deployment to Vercel and Render not yet completed, with `LIMIT-005` and the unperformed screen-reader check remaining disclosed).

![React 18](https://img.shields.io/badge/React-18.3-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-6.28-CA4245?style=flat&logo=reactrouter&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-1.7-5A29E4?style=flat&logo=axios&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=flat&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat&logo=express&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-Database-47A248?style=flat&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-8.9-880000?style=flat&logo=mongoose&logoColor=white)
![REST API](https://img.shields.io/badge/API-REST_JSON-0EA5E9?style=flat)
![JWT Auth](https://img.shields.io/badge/Auth-HTTP--Only_JWT_%2B_CSRF-4B5563?style=flat)
![Security](https://img.shields.io/badge/Security-bcrypt_%2B_Helmet_%2B_CORS-1F2937?style=flat)
![Validation](https://img.shields.io/badge/Validation-Express_Validator-0F766E?style=flat)
![Backend Tests](https://img.shields.io/badge/Backend_Tests-Jest_%2B_Supertest_(Phase_11%3A_152)-C21325?style=flat&logo=jest&logoColor=white)
![Frontend Tests](https://img.shields.io/badge/Frontend_Tests-Vitest_%2B_RTL_(Phase_11%3A_89)-6E9F18?style=flat&logo=vitest&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)
[![Backend CI](https://github.com/AkashDas-AI/online-learning-course-recommendation-platform/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/AkashDas-AI/online-learning-course-recommendation-platform/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/AkashDas-AI/online-learning-course-recommendation-platform/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/AkashDas-AI/online-learning-course-recommendation-platform/actions/workflows/frontend-ci.yml)

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [User Roles](#user-roles)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Recommendation Algorithm](#recommendation-algorithm)
- [Database Design](#database-design)
- [Authentication and Security](#authentication-and-security)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Catalog Seeding](#catalog-seeding)
- [API Overview](#api-overview)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)
- [Documentation](#documentation)
- [Contributing and License](#contributing-and-license)

---

## Project Overview

The **Online Learning and Course Recommendation Platform** (UI brand: **LearnPath**) addresses two common gaps in entry-level course portals: unguided course discovery and fragmented enrollment/progress state.

- **Intended Users:** Learners (students) discovering and tracking courses, instructors authoring and publishing curricula, and administrators overseeing catalog governance.
- **Core Solution:** A decoupled React 18 SPA communicating over a credentialed REST API with an Express backend and MongoDB Atlas database. It combines transparent, formula-based course recommendations with atomic lesson-level progress tracking and server-authoritative role-based access control.
- **Scope Distinction:** This project is an academic and portfolio engineering implementation rather than a commercial multi-tenant LMS. Payments, video streaming/CDN hosting, email verification providers, and multi-instance Redis rate-limit stores are outside the current scope and documented transparently under [Known Limitations](#known-limitations).

---

## Features

- **User Registration and Login:** Student self-registration with 12-character password policy, common-password blocklist, confirmation matching, explicit Terms/Privacy consent timestamping, and login with progressive throttling.
- **Secure Authentication and Logout:** HS256 JWT tokens stored in `HttpOnly` cookies, server-side `tokenVersion` revocation on logout, double-submit CSRF protection (`X-CSRF-Token`), and `no-store` cache headers on auth endpoints.
- **Role-Based Access Control (RBAC):** Backend `protect` and `authorize` middleware enforcing `student`, `instructor`, and `admin` permissions, paired with frontend `ProtectedRoute` guards and role-filtered navigation.
- **Public Course Browsing and Details:** Search with debounce, category tabs with live published counts, level and sort filters, pagination, syllabus inspection, and safe 404 handling.
- **Instructor and Admin Course Management:** Create, edit, reorder lessons, publish/unpublish, and delete courses with strict instructor ownership checks (admins can manage across instructors) and `409 COURSE_HAS_DEPENDENCIES` deletion protection when enrollments or progress records exist.
- **Course Enrollment:** One-click student enrollment on published courses with duplicate-enrollment (`409 ALREADY_ENROLLED`) protection backed by a MongoDB unique compound index, plus `My Courses` filtering (`All`, `Active`, `Completed`, `Dropped`) and pagination.
- **Student Learning Progress Tracking and Lesson Completion:** Idempotent lesson completion (`$addToSet`), unique-lesson percentage calculation, automatic `active` to `completed` enrollment transition at `100%`, and dedicated `Learning Progress` views.
- **Personalized Course Recommendations:** Deterministic weighted scoring (`R = 0.40I + 0.25S + 0.20C + 0.15T`), exclusion of already-enrolled courses, cold-start catalog fallback, and expandable per-factor score breakdowns.
- **Student Dashboard:** Live enrollment counts, lessons completed ratio, top recommendation match score, and recent learning activity timestamps (`lastCompletedAt` / `lastAccessedAt`).
- **Administrative Dashboard:** Live managed-course totals (total, published, draft), category breakdown, and bounded course-level distribution metrics.
- **Responsive and Accessible User Interface:** Warm-neutral Tailwind CSS design system, mobile navbar menu and collapsible sidebar drawer (`Escape` close), `Skip to main content` landmarks, `Modal` keyboard focus trapping/restoration, and `aria-live` / `role="alert"` feedback.

---

## User Roles

| Role | Registration / Assignment | Implemented Capabilities & Access Boundaries |
| :--- | :--- | :--- |
| **Student** | Public registration (`POST /api/auth/register` always assigns `student`) | Browse public catalog, view Student Dashboard, enroll in published courses, view `My Courses`, mark lessons complete, track `Learning Progress`, and view personalized `Recommendations`. Denied access to `/manage/courses` and `/admin`. |
| **Instructor** | Promoted in development via `server/scripts/promoteInstructor.js` | Access `/manage/courses` to create, edit, reorder lessons, publish/unpublish, and delete **only their own** courses (`assertCourseOwnership`). Denied access to student-only enrollment/progress/recommendation APIs and `/admin`. |
| **Administrator** | Promoted in development via `server/scripts/promoteAdmin.js` | Access `/admin` (`AdminDashboardPage`) for live course and category metrics, and manage/publish/unpublish/delete courses across **all** instructors. Denied access to student-only enrollment/progress/recommendation routes. |

---

## Screenshots

All ten screenshots below were captured at `1920 x 1080` (16:9) from the running application, MongoDB Atlas Data Explorer, and Postman (see [images/README.md](images/README.md)).

### 1. Registration Page
![Registration Page](images/01-register-page.png)
*Account registration form with full name, email, password visibility toggles, skill-level selection, and policy consent.*

### 2. Login Page
![Login Page](images/02-login-page.png)
*Sign-in interface with email/password inputs and Show/Hide password toggle.*

### 3. Student Dashboard
![Student Dashboard](images/03-learner-dashboard.png)
*Authenticated student dashboard displaying live enrollment KPIs, lesson completion ratio, enrolled courses, top recommendations, and recent learning activity.*

### 4. Course Catalog
![Course Catalog](images/04-course-listing.png)
*Public course catalog with debounced search, live category filter tabs with published counts, level/sort controls, and course cards.*

### 5. Course Details and Lesson Syllabus
![Course Details](images/05-course-details.png)
*Course overview, instructor metadata, syllabus lesson list with completion badges, `Mark Complete` actions, and live progress bar.*

### 6. Recommended Courses
![Recommended Courses](images/06-recommended-courses.png)
*Ranked student recommendations showing weighted match scores (`<score>/100 Match`) and expandable explanation toggles.*

### 7. Enrolled Courses (`My Courses`)
![My Courses](images/07-enrolled-courses.png)
*Student `My Courses` view with authoritative status badges (`Active`, `Completed`), status filter tabs, and progress bars.*

### 8. Progress Tracking
![Progress Tracking](images/08-progress-tracking.png)
*Dedicated `Learning Progress` page showing total tracked courses, completed lessons ratio, and overall page completion.*

### 9. MongoDB Atlas Course Collection
![MongoDB Atlas Course Data](images/09-mongodb-course-data.png)
*MongoDB Atlas Data Explorer displaying `online_learning_platform.courses` documents with `title`, `category`, `instructor`, `level`, `isPublished`, and `lessons`.*

### 10. API Testing (Postman)
![Postman API Testing](images/10-api-testing.png)
*Postman executing `GET http://localhost:5000/api/courses` with `200 OK` status and structured JSON response.*

---

## Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 18 (`^18.3.1`), Vite (`^6.0.0`), Tailwind CSS (`^3.4.17`), React Router DOM (`^6.28.0`), Axios (`^1.7.9`), React Context API |
| **Backend** | Node.js (`v22.x`, ES Modules), Express (`^4.21.2`), MVC-inspired Routes / Controllers / Services, `jsonwebtoken` (`^9.0.2`), `bcrypt` (`^5.1.1`), `express-validator` (`^7.2.0`), `dotenv` (`^16.4.7`) |
| **Database** | MongoDB Atlas, Mongoose ODM (`^8.9.3`) |
| **Security** | Helmet (`^8.0.0`), CORS (`^2.8.5`), `express-rate-limit` (`^7.5.0`), `cookie-parser` (`^1.4.7`), HTTP-only `auth_token` cookies, double-submit `X-CSRF-Token`, progressive login throttling, RBAC |
| **Testing** | Jest (`^29.7.0`) and Supertest (`^7.0.0`) on backend; Vitest (`^2.1.8`) and React Testing Library (`^16.3.3`) on frontend |

---

## Architecture

The application uses a decoupled client-server architecture:

- The **React 18 SPA (`client/`)** communicates exclusively with the backend through REST APIs via a centralized Axios client (`apiClient.js`) configured with `withCredentials: true` and in-memory `X-CSRF-Token` headers.
- The **Express backend (`server/`)** owns all business logic, input validation, authentication, role-based authorization, and ownership enforcement.
- **MongoDB Atlas** is accessed solely through **Mongoose** on the backend; the frontend never connects directly to MongoDB.

```mermaid
flowchart LR
  Client["React 18 + Vite SPA (client/)"]
  API["Express REST API (server/)\nHelmet + CORS + CSRF + JWT + RBAC"]
  Services["Controllers & Services\n(Auth, Courses, Enrollments, Recommendations, Progress)"]
  DB[("MongoDB Atlas\nonline_learning_platform")]

  Client -- "HTTP/JSON + HttpOnly Cookie + X-CSRF-Token" --> API
  API --> Services
  Services -- "Mongoose 8 ODM" --> DB
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/MODULES_AND_WORKFLOWS.md](docs/MODULES_AND_WORKFLOWS.md) for full lifecycle details.

---

## Recommendation Algorithm

`server/services/recommendationService.js` implements a **deterministic, explainable weighted multi-factor scoring algorithm** (not a trained machine-learning or AI model):

```text
R = 0.40 * I + 0.25 * S + 0.20 * C + 0.15 * T
```

| Factor | Weight | Calculation Summary |
| :--- | :--- | :--- |
| **Interest Match (`I`)** | `0.40` | Tokenizes course `title`, `description`, `category.name`, and `tags` at word boundaries against deduplicated `user.interests` (exact single-word/phrase `1.0`, all-token multi-word `0.5`). |
| **Skill Suitability (`S`)** | `0.25` | Deterministic suitability matrix comparing `user.skillLevel` against `course.level` (`100` for exact level match, `25-75` for adjacent/distant levels). |
| **Category Match (`C`)** | `0.20` | `100` when `course.category._id` matches `user.preferredCategories`, otherwise `0`. |
| **Tag Match (`T`)** | `0.15` | Compares deduplicated `user.interests` against deduplicated `course.tags` (`1.0` exact, `0.5` token overlap, normalized by `min(interests, tags)`). |

- **Eligibility and Exclusion:** Only `isPublished: true` courses are scored; courses already in the student's `Enrollment` records (`active`, `completed`, `dropped`) are excluded.
- **Cold-Start Handling:** When a student has no interests, preferred categories, or valid skill level, `isColdStart: true` (`score: 0`) and courses rank deterministically by `averageRating` descending, `reviewCount` descending, and `_id` ascending.
- **Data Basis:** Uses manually authored demonstration courses seeded into MongoDB Atlas alongside instructor-created courses and user-entered profile preferences.

See [docs/RECOMMENDATION_ALGORITHM.md](docs/RECOMMENDATION_ALGORITHM.md) for full scoring rules.

---

## Database Design

MongoDB Atlas (`online_learning_platform`) stores six Mongoose collections (`server/models/`):

| Collection | Model | Key Purpose & Integrity Constraints |
| :--- | :--- | :--- |
| `users` | `User` | Accounts, `bcrypt` `passwordHash` (`select: false`), `role`, `skillLevel`, `interests`, `preferredCategories`, `isActive`, `tokenVersion`, consent metadata. Unique `email` index. |
| `categories` | `Category` | Course categories with unique `name`, unique lowercase `slug`, and `isActive`. |
| `courses` | `Course` | Courses with embedded `lessons[]` subdocuments, `totalLessons` hook, `category` and `instructor` refs, text index (`title`, `description`, `tags`), and `{ category, level, isPublished }`. |
| `enrollments` | `Enrollment` | Student-course enrollments (`active`, `completed`, `dropped`), `progressPercentage`, `completedAt`. Unique compound index `{ student, course }`. |
| `progresses` | `Progress` | Completed lesson IDs per enrollment (`completedLessonIds[]`), `uniqueCompletedLessons`, `progressPercentage`. Unique `{ student, course }` and `enrollment` indexes. |
| `reviews` | `Review` | Schema and unique `{ student, course }` index defined; review API endpoints and UI are deferred (`LIMIT-002`). |

See [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) for the ER diagram and indexing strategy.

---

## Authentication and Security

- **Application-Level Controls Implemented:**
  - `HS256` JWT signing/verification stored in an `HttpOnly` cookie (`auth_token`) with DB-authoritative user/role/`isActive`/`tokenVersion` verification on every protected request (`protect`).
  - Double-submit CSRF protection (`csrf_token` cookie + `X-CSRF-Token` header verified with `crypto.timingSafeEqual`) on state-changing requests.
  - `bcrypt` password hashing (12 rounds in dev/prod), 12-128 character complexity policy, common-password blocklist, and progressive failed-login throttling (`429 LOGIN_THROTTLED`).
  - Helmet HTTP headers, `no-store` cache headers on auth routes, strict `CLIENT_URL` CORS allowlist, `10kb` JSON body limits, `express-validator` input typing (blocking NoSQL operator objects), `ALLOWED_UPDATE_FIELDS` mass-assignment protection, and redacted security logging (`securityLogger.js`).
- **Deployment-Specific Security Configuration (Not Yet Verified in Live Production):**
  - Production cross-origin HTTPS cookie attributes (`COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`) and live untrusted-origin CORS checks remain deferred to live cloud deployment (`LIMIT-005`).

See [docs/AUTHENTICATION_AND_AUTHORIZATION.md](docs/AUTHENTICATION_AND_AUTHORIZATION.md).

---

## Project Structure

```text
Online Learning & Course Recommendation Platform/
├── client/                         # React 18 + Vite + Tailwind CSS frontend
│   ├── .env.example                # Public VITE_API_BASE_URL template
│   ├── package.json
│   └── src/
│       ├── components/             # common/, courses/, dashboard/, layout/
│       ├── constants/              # routes.js, mockData.js (retired from live views)
│       ├── context/                # AuthContext.jsx
│       ├── hooks/                  # useAuth.js
│       ├── layouts/                # MainLayout, AuthLayout, DashboardLayout
│       ├── pages/                  # 13 routed pages (public, student, instructor, admin, 404)
│       ├── routes/                 # AppRouter.jsx, ProtectedRoute.jsx
│       ├── services/               # apiClient, auth, course, enrollment, progress, recommendation
│       ├── tests/                  # 15 Vitest + React Testing Library test files
│       └── utils/                  # formatters.js, passwordStrength.js
├── server/                         # Node.js + Express REST API (ESM)
│   ├── .env.example                # Backend environment variable template
│   ├── package.json
│   ├── app.js                      # Express app & middleware pipeline
│   ├── server.js                   # HTTP bootstrap & graceful shutdown
│   ├── config/                     # env.js, database.js, cors.js
│   ├── controllers/                # HTTP request/response handlers
│   ├── middleware/                 # auth, csrf, loginThrottle, rateLimiter, security, errorHandler
│   ├── models/                     # User, Category, Course, Enrollment, Progress, Review
│   ├── routes/                     # Centralized /api route modules
│   ├── scripts/                    # seedCatalog.js, promoteInstructor.js, promoteAdmin.js
│   ├── services/                   # Business logic & MongoDB operations
│   ├── tests/                      # 17 Jest + Supertest test suites
│   ├── utils/                      # ApiError, cookie, password, passwordPolicy, securityLogger, token
│   └── validators/                 # express-validator request rules
├── docs/                           # Public technical documentation (README.md + 12 docs)
├── images/                         # 10 verified 1920x1080 screenshots + images/README.md
├── seed-catalog.ps1                # Root PowerShell wrapper for development catalog seeding
├── .gitignore
├── package.json                    # Root helper scripts
└── README.md
```

---

## Installation and Setup

### Prerequisites
- **Node.js:** `v22.x` (verified with `v22.23.2`)
- **npm:** `12.x` (verified with `12.0.2`)
- **MongoDB Atlas:** Cluster with a `readWrite` database user for `online_learning_platform` and your local IP in Atlas Network Access

### Setup Steps

1. **Clone the repository:**
   ```powershell
   git clone https://github.com/AkashDas-AI/online-learning-course-recommendation-platform.git
   cd online-learning-course-recommendation-platform
   ```
2. **Install dependencies** (installs both `client/` and `server/` packages):
   ```powershell
   npm run install:all
   ```
3. **Configure backend environment variables:**
   ```powershell
   Copy-Item server/.env.example server/.env
   ```
   Edit `server/.env` with your MongoDB Atlas `MONGODB_URI`, a strong 32+ character `JWT_SECRET`, and `CLIENT_URL=http://localhost:5173`.
4. **Configure frontend environment variables:**
   ```powershell
   Copy-Item client/.env.example client/.env
   ```
5. **Start the backend API server** (port `5000`):
   ```powershell
   npm run dev:server
   ```
6. **Start the frontend Vite dev server** (port `5173`, in a second terminal):
   ```powershell
   npm run dev:client
   ```

> **Windows Note (`ISSUE-001`):** Because the workspace folder name contains `&`, package scripts in `client/package.json` and `server/package.json` invoke `node ./node_modules/...` directly rather than `.cmd` shims.

---

## Environment Variables

Local `.env` files are excluded by `.gitignore` and must never be committed. Only `.env.example` placeholder templates are tracked.

- **Backend (`server/.env` - private):** Holds `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV`, `PORT`, `CLIENT_URL`, cookie settings (`COOKIE_NAME`, `COOKIE_SECURE`, `COOKIE_SAME_SITE`, `COOKIE_MAX_AGE_MS`), optional `DNS_SERVERS`, and rate-limit/session settings. Database credentials and `JWT_SECRET` must remain backend-only.
- **Frontend (`client/.env` - public at build time):** Holds `VITE_API_BASE_URL=http://localhost:5000/api`. All `VITE_` variables are bundled into browser JavaScript and must never contain secrets.

See [docs/DEPENDENCIES_AND_CONFIGURATION.md](docs/DEPENDENCIES_AND_CONFIGURATION.md) for the full variable table.

---

## Catalog Seeding

A development-only catalog seeder initializes **4 categories** (`Web Development`, `Data Science and Machine Learning`, `Cloud and DevOps`, `UI/UX Design`) and **6 published demonstration courses** idempotently without overwriting existing courses or user drafts:

```powershell
.\seed-catalog.ps1
```

Or via npm with explicit confirmation:

```powershell
npm --prefix server run seed:catalog -- --confirm
```

- **Safeguards:** Restricted to `NODE_ENV=development`, requires explicit confirmation, targets active instructor `instructor.test@example.com` by default (failing safely without silent fallback if missing/inactive, or accepting `--instructor-email=<email>`), and always disconnects MongoDB in `finally`.
- **Scope Note:** The 4 categories and 6 courses form a demonstration dataset for development and evaluation, not a comprehensive production catalog.

---

## API Overview

All backend routes are mounted under `/api`:

| Prefix | Scope | Highlights |
| :--- | :--- | :--- |
| `/api/health` | Public | Operational health check and ISO timestamp |
| `/api/auth` | Public / Protected | `GET /csrf`, `POST /register`, `POST /login`, `POST /logout`, `GET /me` |
| `/api/categories` | Public | `GET /` active categories with aggregated `publishedCourseCount` |
| `/api/courses` | Public / Instructor / Admin | Public catalog & details; `/manage` CRUD, `publish`, `unpublish`, dependency-guarded `DELETE` |
| `/api/enrollments` | Student | `POST /`, `GET /` (filter/paginate), `GET /:id` |
| `/api/recommendations` | Student | `GET /` (`limit` `1..50`) ranked courses with breakdowns & cold-start state |
| `/api/progress` | Student | `GET /`, `GET /:courseId`, `POST /:courseId/lessons/:lessonId/complete` |

See [docs/API_REFERENCE.md](docs/API_REFERENCE.md) for complete payloads, query parameters, and error codes.

---

## Testing

### Phase 11 Recorded Verification Results
The following results were recorded during Phase 11 consolidation (not re-executed during this documentation task):

- **Backend (`Jest` + `Supertest`):** `17` test suites, `152` tests passed (`0` failed, `0` skipped)
- **Frontend (`Vitest` + `React Testing Library`):** `15` test files, `89` tests passed (`0` failed, `0` skipped)
- **Combined Automated Tests:** `241` passing tests
- **Frontend Production Build (`Vite`):** Passed (`142` modules transformed)
- **Manual Browser Verification:** `11/11` user-confirmed browser, DevTools (`HttpOnly` / `X-CSRF-Token`), responsive (`375x812`, `320x700`, desktop), and keyboard checks passed; basic screen-reader inspection recorded as not performed (screen-reader software unavailable).

### Running Tests and Build Locally

```powershell
# Run all backend Jest suites
npm run test:server

# Run all frontend Vitest suites
npm run test:client

# Build frontend production bundle (client/dist)
npm run build:client
```

### Continuous Integration (GitHub Actions)
- **Workflows:** `.github/workflows/backend-ci.yml` (`server/**` pushes/PRs to `main` and `workflow_dispatch`) and `.github/workflows/frontend-ci.yml` (`client/**` pushes/PRs to `main` and `workflow_dispatch`).
- **Runtime and Commands:** Uses `ubuntu-latest` with Node.js `22`, `npm ci` against `server/package-lock.json` and `client/package-lock.json`, runs `npm test` on backend and frontend, and runs `npm run build` on frontend.
- **Secrets and Scope:** Both workflows run with `permissions: {}` (job-level `contents: read`), pinned SHA actions, and zero repository secrets or live MongoDB Atlas connections (using mocked/isolated test configurations).
- **Verified GitHub-Hosted Runs (Commit `a6df19f`):**
  - Backend CI: Passed (`17/17` Jest suites, `152/152` tests in `6.202 s`) - [Run #50183350161](https://github.com/AkashDas-AI/online-learning-course-recommendation-platform/actions/runs/50183350161)
  - Frontend CI: Passed (`15/15` Vitest files, `89/89` tests in `7.31s`; Vite build `142` modules in `1.43s`) - [Run #50183350154](https://github.com/AkashDas-AI/online-learning-course-recommendation-platform/actions/runs/50183350154)

See [docs/TESTING_REPORTS.md](docs/TESTING_REPORTS.md) for full execution logs.

---

## Deployment

- **Intended Architecture (Not Yet Deployed or Verified in Production):**
  - **Frontend:** Vercel (static Vite build from `client/dist`, `VITE_API_BASE_URL` pointing to Render API)
  - **Backend:** Render (`server/server.js`, `NODE_ENV=production`)
  - **Database:** MongoDB Atlas
- **Required Production Configuration:**
  - Set `CLIENT_URL` to the exact Vercel origin(s) (wildcards `*` are rejected).
  - Set `TRUST_PROXY=true`, `COOKIE_SECURE=true`, and `COOKIE_SAME_SITE=none` for cross-origin HTTPS cookies (`LIMIT-005`).
  - Provision a strong `JWT_SECRET` and configure Redis before multi-instance horizontal scaling (`LIMIT-003`).

---

## Known Limitations

All tracked constraints from [docs/DEBUGGING_AND_KNOWN_ISSUES.md](docs/DEBUGGING_AND_KNOWN_ISSUES.md) remain honestly documented:

- `ISSUE-001`: Workspace path `&` requires direct `node ./node_modules/...` package scripts on Windows (mitigated).
- `LIMIT-001`: `AdminDashboardPage` displays live course/category metrics; user, enrollment, and revenue analytics endpoints are deferred.
- `LIMIT-002`: `Review` model/indexes exist, while review API endpoints and UI remain deferred.
- `LIMIT-003`: In-memory `loginThrottle.js` (`Map`) is single-instance only; horizontal scaling requires Redis.
- `LIMIT-004`: Registration persists consent (`acceptedTerms`, `termsAcceptedAt`, `policyVersion`), while finalized legal policy text pages are pending.
- `LIMIT-005`: Production cross-origin HTTPS cookies (`SameSite=None; Secure=true`) and email-provider verification/recovery remain deferred to deployment.
- `LIMIT-006`: Earlier manual PowerShell run encountered `INVALID_CREDENTIALS` on an unconfirmed second instructor email (covered by automated Jest tests).
- `LIMIT-007`: Static catalog category slugs resolved in Phase 8 Data Readiness Task 2.
- `LIMIT-008`: `enrollmentService.findEnrollmentForCourse` scans paginated `GET /api/enrollments` (up to 20 pages of 50) instead of a dedicated `?courseId=` filter.
- `LIMIT-009`: No frontend profile-editing UI exists yet to update `skillLevel`, `interests`, or `preferredCategories` after registration.
- `LIMIT-010`: `completeLessonService` updates `Progress` and `Enrollment` sequentially with atomic `$addToSet` and `$lte` guards rather than multi-document MongoDB transactions.

---

## Future Improvements

- Add a student profile-preference editor UI for updating `skillLevel`, `interests`, and `preferredCategories` post-registration (`LIMIT-009`).
- Implement `Review` API endpoints and course review UI using the existing `Review` Mongoose model (`LIMIT-002`).
- Add optional `?courseId=` filtering on `GET /api/enrollments` (`LIMIT-008`) and dedicated admin user/enrollment analytics endpoints (`LIMIT-001`).
- Replace the in-memory login throttle store with Redis for multi-instance production deployments (`LIMIT-003`).
- Complete cloud deployment verification on Vercel, Render, and MongoDB Atlas (`LIMIT-005`) and screen-reader accessibility testing with NVDA.

---

## Documentation

- [docs/README.md](docs/README.md) - Technical documentation index
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) - Project overview and 12-phase tracker
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - System architecture and data flow
- [docs/MODULES_AND_WORKFLOWS.md](docs/MODULES_AND_WORKFLOWS.md) - Frontend and backend modules
- [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) - MongoDB schemas, relationships, and indexes
- [docs/API_REFERENCE.md](docs/API_REFERENCE.md) - REST endpoints, payloads, and errors
- [docs/AUTHENTICATION_AND_AUTHORIZATION.md](docs/AUTHENTICATION_AND_AUTHORIZATION.md) - Auth, CSRF, RBAC, and dev promotion scripts
- [docs/RECOMMENDATION_ALGORITHM.md](docs/RECOMMENDATION_ALGORITHM.md) - Weighted scoring formula and cold-start design
- [docs/ENROLLMENT_AND_PROGRESS.md](docs/ENROLLMENT_AND_PROGRESS.md) - Enrollment and lesson progress workflows
- [docs/DEPENDENCIES_AND_CONFIGURATION.md](docs/DEPENDENCIES_AND_CONFIGURATION.md) - Dependencies and environment variables
- [docs/TESTING_REPORTS.md](docs/TESTING_REPORTS.md) - Automated and manual verification records
- [docs/DEBUGGING_AND_KNOWN_ISSUES.md](docs/DEBUGGING_AND_KNOWN_ISSUES.md) - Known limitations and debugging log
- [docs/EXECUTION_LOG.md](docs/EXECUTION_LOG.md) - Chronological development log
- [images/README.md](images/README.md) - Screenshot index and metadata

---

## Contributing and License

This repository is maintained as an academic and portfolio project by **Akash Das**. Contributions, issue reports, and technical review feedback are welcome via standard pull requests once hosted on GitHub.

**License:** This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
