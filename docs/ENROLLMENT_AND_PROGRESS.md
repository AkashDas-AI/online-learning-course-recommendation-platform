# Enrollment and Progress Tracking

> **Status:** Phases 7 & 9 Complete — Phase 11 Task 4 End-to-End Enrollment & Progress Workflows Verified  
> **Last Updated:** 2026-12-18

---

## 1. Enrollment System (Phase 7 Task 1 Implemented)
- **Role & Ownership:** Only authenticated `student` users (`protect` + `authorize('student')`) can enroll (`POST /api/enrollments`) or read enrollments (`GET /api/enrollments`, `GET /api/enrollments/:id`). Student identity is always assigned from `req.user.id`; unexpected body fields (`student`, `status`, `progressPercentage`) are rejected (`400 VALIDATION_ERROR`).
- **Course Availability:** Enrollments require an existing, published course (`isPublished: true`). Missing or unpublished courses return `404 COURSE_NOT_FOUND`.
- **Duplicate & Concurrency Protection:** `createEnrollmentService` performs an application-level `Enrollment.findOne({ student, course })` check and relies on the `Enrollment` schema's unique compound index `{ student: 1, course: 1 }` as the final concurrency safeguard, translating MongoDB `11000` errors into `409 ALREADY_ENROLLED`.
- **Defaults & Statuses:** Preserves schema defaults (`status: 'active'`, `progressPercentage: 0`, `completedAt: null`). Allowed statuses are `active`, `completed`, and `dropped`.
- **Frontend Enrollment Flow (Phase 7 Task 2 Implemented):**
  - `client/src/services/enrollmentService.js` provides `enrollInCourse`, `getMyEnrollments`, and `findEnrollmentForCourse` (with `AbortController` `signal` support).
  - On `CourseDetailsPage`, guests see `Sign in to Enroll` (redirecting to `/login` with `state.from` preserved and validated against open redirects in `LoginPage`), authenticated students see `Checking enrollment status...` → `Enroll Now` (with pending lock) or `Enrolled` + `Go to My Courses` (`/my-courses`), and `409 ALREADY_ENROLLED` transitions cleanly to the enrolled state. Instructors and admins do not see student enrollment controls.
  - On `MyCoursesPage` (`/my-courses`, protected by `ProtectedRoute allowedRoles={['student']}`), students view live enrollments via `GET /api/enrollments`, filter by `All`, `Active`, `Completed`, or `Dropped` (resetting pagination to page 1), navigate pages via `Pagination`, see authoritative status badges (`Active` / `Completed` / `Dropped`) + informational `progressPercentage` without inferring status from progress, and navigate to `/courses/:id` when the course is available.
- **Student Dashboard Integration (Phase 8 Data Readiness Task 4 & Phase 9 Task 4):** `DashboardPage` (`/dashboard`) loads live `GET /api/enrollments` (`limit: 50`), `GET /api/progress` (`limit: 50`), and `GET /api/recommendations` (`limit: 2`) data for authenticated `student` users (using `AbortController` + request sequence guards, authoritative `active`/`completed` counts excluding `dropped`, `Lessons Completed` percentage/ratio, and `Recent Learning Activity` derived from real `Progress.lastCompletedAt` and `Enrollment.lastAccessedAt` timestamps with an honest `"No recent learning activity yet."` empty state), and skips student-only APIs for `instructor`/`admin` roles.
- **Pending Tasks:** Phase 9 Progress Tracking (`Progress` mutations and lesson completion) and any Phase 7 closure/status-management enhancements remain deferred.

---

## 2. Progress Tracking System (Phase 9 Task 1 Implemented)
- **Endpoints (`server/routes/progressRoutes.js`):**
  - `GET /api/progress` — paginated progress summaries for `req.user.id`.
  - `GET /api/progress/:courseId` — course progress for an enrolled student (derived `0%` view when no `Progress` record exists yet).
  - `POST /api/progress/:courseId/lessons/:lessonId/complete` — idempotent, CSRF-protected lesson completion.
- **Authorization & Ownership:** Strictly `protect` + `authorize('student')`; student identity always comes from `req.user.id`; requires an existing non-dropped `Enrollment` (`404 ENROLLMENT_NOT_FOUND` / `409 ENROLLMENT_DROPPED`) and verifies `lessonId` exists in `Course.lessons` (`404 LESSON_NOT_FOUND`).
- **Concurrency & Consistency Strategy:** Uses atomic `$addToSet` upsert on `Progress` (`{ student, course }`) with MongoDB `11000` duplicate-key recovery, `$size`-guarded metrics updates (with `Progress.findById` re-read on concurrent additions), `$pull` pruning of removed lessons, and conditional `Enrollment` synchronization (`progressPercentage: { $lte: metrics.progressPercentage }` when the course lesson count has not changed, preventing stale concurrent requests from lowering `progressPercentage` or reverting `completed` status, while still allowing downward recalculation when lessons are added). Multi-document MongoDB transactions are not required/assumed so the service works identically across Atlas replica sets and standalone/mocked environments (`LIMIT-010`).

- **Student Progress Page (`ProgressPage` — Phase 9 Task 3):**
  - `/progress` is protected under `ProtectedRoute allowedRoles={['student']}` and displays live `GET /api/progress` data (`page`, `limit: 10`) with KPIs, authoritative `enrollment.status` badges (`Active`, `Completed`, `Dropped`), unique completed/total lesson counts, last activity dates, course links, `Pagination`, `AbortController` + sequence guards, and an honest `Enrolled Courses Not Started Yet (0% Progress)` list for active enrollments without a `Progress` record yet.
  - `client/src/services/progressService.js` provides `getMyProgress`, `getCourseProgress`, and `completeLesson` (reusing `apiClient`, `withCredentials: true`, in-memory `X-CSRF-Token`, and `AbortSignal` support).
  - On `CourseDetailsPage`, only enrolled students (`isStudent && enrollment`) fetch `GET /api/progress/:courseId` and see the live progress bar (`role="progressbar"`), authoritative completed/total count, `Completed` lesson badges, and per-lesson `Mark Complete` buttons (with per-lesson pending locks, `409 ENROLLMENT_DROPPED` / `401` / `403` / `404` / retry handling, and `AbortController` race guards). Guests, non-enrolled students, and staff (`instructor`/`admin`) never see lesson completion controls.

### Progress Calculation Formula
```text
Course Progress (%) = totalLessons > 0
  ? min(100, max(0, round((uniqueCompletedLessons / totalLessons) * 100)))
  : 0
```

---

## 3. State Transitions & Edge Cases
- Reaching `100%` transitions an `active` enrollment to `completed` and sets `completedAt`.
- Repeated completion of the same lesson is idempotent (`alreadyCompleted: true`) and never inflates `uniqueCompletedLessons` or `progressPercentage`.
- Existing `completed` or `dropped` enrollments are never silently downgraded if course lessons change later.
- Phase 11 Task 4 integration tests verified sequential `0% -> 50% -> 100%` (`completed`) transitions, idempotent repeat completion, unpublished-before-enrollment `404 COURSE_NOT_FOUND`, and simulated-refresh progress persistence on `CourseDetailsPage` (subject to `LIMIT-010` sequential-write semantics).
