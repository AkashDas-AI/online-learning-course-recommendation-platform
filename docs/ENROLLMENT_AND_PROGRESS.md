# Enrollment and Progress Tracking

> **Status:** Phase 7 Task 1 Backend Enrollment API Implemented (Frontend Enrollment UI & Phase 9 Progress Tracking Pending)  
> **Last Updated:** 2026-12-17

---

## 1. Enrollment System (Phase 7 Task 1 Implemented)
- **Role & Ownership:** Only authenticated `student` users (`protect` + `authorize('student')`) can enroll (`POST /api/enrollments`) or read enrollments (`GET /api/enrollments`, `GET /api/enrollments/:id`). Student identity is always assigned from `req.user.id`; unexpected body fields (`student`, `status`, `progressPercentage`) are rejected (`400 VALIDATION_ERROR`).
- **Course Availability:** Enrollments require an existing, published course (`isPublished: true`). Missing or unpublished courses return `404 COURSE_NOT_FOUND`.
- **Duplicate & Concurrency Protection:** `createEnrollmentService` performs an application-level `Enrollment.findOne({ student, course })` check and relies on the `Enrollment` schema's unique compound index `{ student: 1, course: 1 }` as the final concurrency safeguard, translating MongoDB `11000` errors into `409 ALREADY_ENROLLED`.
- **Defaults & Statuses:** Preserves schema defaults (`status: 'active'`, `progressPercentage: 0`, `completedAt: null`). Allowed statuses are `active`, `completed`, and `dropped`.
- **Pending Tasks (Tasks 2–5):** Frontend enrollment action on `CourseDetailsPage`, `MyCoursesPage` integration, and related UI tests remain planned for subsequent Phase 7 tasks.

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
