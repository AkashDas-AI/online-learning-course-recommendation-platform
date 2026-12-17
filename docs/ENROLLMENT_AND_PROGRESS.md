# Enrollment and Progress Tracking

> **Status:** Phase 7 Tasks 1–3 Implemented (Backend API, Course Details Enrollment & My Courses Page; Phase 9 Progress Tracking Pending)  
> **Last Updated:** 2026-12-17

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
- **Pending Tasks:** Phase 9 Progress Tracking (`Progress` mutations and lesson completion) and any Phase 7 closure/status-management enhancements remain deferred.

---

## 2. Progress Tracking System
*How lesson/module completions are recorded, how overall course completion percentage is computed, and how progress updates propagate to the UI and database will be documented here.*

### Progress Calculation Formula
```text
Course Progress (%) = TBD
```

---

## 3. State Transitions & Edge Cases
*Handling of course content updates after enrollment, idempotent lesson completion requests, and certificate/completion triggers will be documented here.*
