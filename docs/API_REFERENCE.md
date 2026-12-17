# API Reference

> **Status:** Phase 9 Task 1 — Backend Progress Tracking API Implemented (Health + Auth + Courses + Categories + Enrollments + Recommendations + Progress)  
> **Last Updated:** 2026-12-18

---

## 1. Conventions
- **Base URL:** `http://localhost:5000/api` (configured via `VITE_API_BASE_URL` on client)
- **Content-Type:** `application/json` (body size limit `10kb`)
- **Credential Handling:** `withCredentials: true` on client; `credentials: true` on server CORS
- **Rate Limiting:** `200` requests / 15 min (dev/test), `100` requests / 15 min (production); standard `RateLimit-*` headers enabled
- **Standard Success Response Format:**
  ```json
  {
    "success": true,
    "message": "Human-readable message",
    "data": {}
  }
  ```
- **Standard Error Response Format:**
  ```json
  {
    "success": false,
    "message": "Human-readable error message",
    "error": {
      "code": "ERROR_CODE"
    }
  }
  ```

---

## 2. Endpoint Groups

### Health & System

#### `GET /api/health`
- **Access:** Public (rate-limited under `/api`)
- **Purpose:** Confirms the Express API process is running and responding. Does **not** verify MongoDB, authentication, or future modules.
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "API is running",
    "data": {
      "application": "Online Learning & Course Recommendation Platform",
      "status": "operational",
      "timestamp": "2026-12-16T01:00:00.000Z"
    }
  }
  ```

### Unknown Routes (`404 Not Found`)
Any unmatched path returns HTTP `404` via `notFoundHandler`:
```json
{
  "success": false,
  "message": "Route not found: /api/unknown",
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "path": "/api/unknown"
  }
}
```

### Common Middleware Error Responses
- **Malformed JSON (`400 Bad Request`):** `error.code = "INVALID_JSON"`
- **Disallowed CORS Origin (`403 Forbidden`):** `error.code = "CORS_ORIGIN_DENIED"`
- **Rate Limit Exceeded (`429 Too Many Requests`):** `error.code = "RATE_LIMIT_EXCEEDED"`

### Authentication (`/api/auth`) — Integrated with `client/src/services/authService.js`

#### `GET /api/auth/csrf`
- **Access:** Public (`no-store` cache headers)
- **Success (`200 OK`):** Sets `csrf_token` cookie and returns `{ "success": true, "message": "CSRF token issued.", "data": { "csrfToken": "<hex>" } }`.

#### `POST /api/auth/register`
- **Access:** Public (requires `X-CSRF-Token` header matching `csrf_token` cookie)
- **Request Body:** `{ "name": "Akash Das", "email": "akash@example.com", "password": "<12+ chars strong>", "confirmPassword": "<matching>", "acceptedTerms": true, "skillLevel?": "Beginner|Intermediate|Advanced", "interests?": ["MERN"] }`
- **Success (`201 Created`):** Sets `HttpOnly` JWT cookie (`auth_token`), rotates `csrf_token`, and returns `{ "success": true, "message": "Registration successful.", "data": { "user": { ... }, "csrfToken": "<hex>" } }`.
- **Errors:** `400 VALIDATION_ERROR` (with `error.details`), `403 CSRF_TOKEN_INVALID`, `409 EMAIL_ALREADY_EXISTS`.

#### `POST /api/auth/login`
- **Access:** Public (requires `X-CSRF-Token` header; protected by `loginThrottleMiddleware`)
- **Request Body:** `{ "email": "akash@example.com", "password": "<password>" }`
- **Success (`200 OK`):** Sets `HttpOnly` JWT cookie (`auth_token`), rotates `csrf_token`, and returns `{ "success": true, "message": "Login successful.", "data": { "user": { ... }, "csrfToken": "<hex>" } }`.
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 CSRF_TOKEN_INVALID`, `429 LOGIN_THROTTLED`.

#### `POST /api/auth/logout`
- **Access:** Public
- **Success (`200 OK`):** Clears `auth_token` cookie and returns `{ "success": true, "message": "Logout successful.", "data": null }`.

#### `GET /api/auth/me`
- **Access:** Protected (`protect` middleware via `auth_token` HTTP-only cookie or `Authorization: Bearer <token>`)
- **Success (`200 OK`):** Returns `{ "success": true, "message": "Authenticated user retrieved.", "data": { "user": { "id", "name", "email", "role", "skillLevel", "interests", "isActive", "createdAt" } } }`.
- **Errors:** `401 UNAUTHORIZED` (missing/malformed/expired/invalid token, deleted user, or inactive account).

### Common Middleware Error Responses
- **Unauthorized (`401`):** `error.code = "UNAUTHORIZED"`
- **Forbidden (`403`):** `error.code = "FORBIDDEN"` (authenticated user lacks required RBAC role)
### Categories (`/api/categories`) — Phase 8 Data Readiness Task 2

#### `GET /api/categories`
- **Access:** Public (no authentication required). Read-only endpoint.
- **Behavior:** Aggregates active categories (`isActive: true`) sorted by `name` ascending, with `publishedCourseCount` counting only `isPublished: true` courses (`0` when none exist; unpublished courses excluded).
- **Success (`200 OK`):** `{ "success": true, "message": "Categories retrieved.", "data": { "categories": [{ "_id", "name", "slug", "description", "publishedCourseCount" }] } }`
- **Frontend Consumer:** `courseService.getCategories` (`CoursesPage` filter tabs with real counts + `ManageCourseFormPage` category dropdown).

### Courses & Content (`/api/courses`)

#### `GET /api/courses`
- **Access:** Public (`isPublished: true` courses only)
- **Query Params:** `search?`, `category?` (`ObjectId` or slug), `level?` (`Beginner|Intermediate|Advanced`), `sort?` (`newest|popular|rating|duration-asc|duration-desc`), `page?` (default `1`), `limit?` (1–50, default `12`)
- **Success (`200 OK`):** `{ "success": true, "message": "Published courses retrieved.", "data": { "courses": [...], "pagination": { "page", "limit", "totalItems", "totalPages", "hasNextPage", "hasPrevPage" } } }`
- **Frontend Consumer:** `courseService.getPublishedCourses` (`client/src/services/courseService.js`) serializes non-default query parameters, attaches `AbortController` `signal`, and normalizes course objects for `CoursesPage`.

#### `GET /api/courses/:id`
- **Access:** Public (`isPublished: true` only; unpublished/missing returns `404 COURSE_NOT_FOUND`)
- **Errors:** `400 VALIDATION_ERROR` (invalid `ObjectId`), `404 COURSE_NOT_FOUND`
- **Frontend Consumer:** `courseService.getPublishedCourseById` loads published course details and sorted lessons for `CourseDetailsPage`.

#### `GET /api/courses/manage` & `GET /api/courses/manage/:id`
- **Access:** Protected (`protect` + `authorize('instructor', 'admin')`). Instructors see/access only courses they own; admins access all.
- **Query Params (`/manage`):** Same as `GET /api/courses` plus `isPublished?` (`true|false`).
- **Frontend Consumer:** `courseService.getManagedCourses` (`ManageCoursesPage`) and `courseService.getManagedCourseById` (`ManageCourseFormPage`).

#### `POST /api/courses`
- **Access:** Protected (`csrfProtection` + `protect` + `authorize('instructor', 'admin')`). Assigns `instructor: req.user.id` and `isPublished: false`; generates unique `slug`.
- **Body:** `{ "title", "description", "category", "level?", "durationHours", "tags?", "lessons?" }`
- **Errors:** `400 VALIDATION_ERROR`, `400 INVALID_CATEGORY`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `403 CSRF_TOKEN_INVALID`
- **Frontend Consumer:** `courseService.createCourse` (`ManageCourseFormPage` create mode; navigates to `/manage/courses/:id/edit` on success).

#### `PATCH /api/courses/:id`
- **Access:** Protected (`csrfProtection` + `protect` + `authorize('instructor', 'admin')` + ownership check). Allowlists `title`, `description`, `category`, `level`, `tags`, `durationHours`, `lessons`.
- **Frontend Consumer:** `courseService.updateCourse` (`ManageCourseFormPage` edit mode; preserves lesson `_id` on existing lessons).

#### `PATCH /api/courses/:id/publish` & `PATCH /api/courses/:id/unpublish`
- **Access:** Protected (`csrfProtection` + `protect` + `authorize('instructor', 'admin')` + ownership check). Publishing requires `lessons.length >= 1` (`400 PUBLISH_REQUIREMENTS_NOT_MET`).
- **Frontend Consumer:** `courseService.publishCourse` and `courseService.unpublishCourse` (`ManageCoursesPage` and `ManageCourseFormPage`, with unpublish confirmation modal).

#### `DELETE /api/courses/:id`
- **Access:** Protected (`csrfProtection` + `protect` + `authorize('instructor', 'admin')` + ownership check).
- **Dependency Policy:** Blocks hard deletion with `409 COURSE_HAS_DEPENDENCIES` if any `Enrollment` or `Progress` records reference the course (use `/unpublish` instead).
- **Frontend Consumer:** `courseService.deleteCourse` (`ManageCoursesPage`, with permanent-deletion confirmation modal and explicit `409` dependency feedback).

### Enrollments (`/api/enrollments`) — Phase 7 Task 1

#### `POST /api/enrollments`
- **Access:** Protected (`csrfProtection` + `protect` + `authorize('student')`). Assigns `student: req.user.id` and rejects unexpected/protected body fields (`400 VALIDATION_ERROR`).
- **Body:** `{ "courseId": "<course ObjectId>" }`
- **Behavior:** Requires an existing, published course (`404 COURSE_NOT_FOUND` otherwise) and prevents duplicate enrollments via pre-check + MongoDB `11000` unique index translation (`409 ALREADY_ENROLLED`).
- **Success (`201 Created`):** `{ "success": true, "message": "Enrolled in course successfully.", "data": { "enrollment": { ... } } }`
- **Frontend Consumer:** `enrollmentService.enrollInCourse` (`CourseDetailsPage`, with pending lock and `409` treated as enrolled state).

#### `GET /api/enrollments`
- **Access:** Protected (`protect` + `authorize('student')`). Scoped strictly to `student: req.user.id`.
- **Query Params:** `status?` (`active|completed|dropped`), `page?` (default `1`), `limit?` (1–50, default `12`)
- **Success (`200 OK`):** `{ "success": true, "message": "Enrollments retrieved.", "data": { "enrollments": [...], "pagination": { "page", "limit", "totalItems", "totalPages", "hasNextPage", "hasPrevPage" } } }`
- **Populated Course Fields:** `title`, `slug`, `description`, `level`, `durationHours`, `totalLessons`, `averageRating`, `reviewCount`, `isPublished`, `category`, `instructor` (never `lessons`).
- **Frontend Consumer:** `enrollmentService.getMyEnrollments` (`MyCoursesPage` live status-filtered list + pagination) and `findEnrollmentForCourse` (`CourseDetailsPage` initial enrollment lookup).

#### `GET /api/enrollments/:id`
- **Access:** Protected (`protect` + `authorize('student')`). Queries `{ _id: req.params.id, student: req.user.id }` so other students' or nonexistent records return `404 ENROLLMENT_NOT_FOUND`.
- **Errors:** `400 VALIDATION_ERROR` (invalid `ObjectId`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 ENROLLMENT_NOT_FOUND`

### Recommendations (`/api/recommendations`) — Phase 8 Task 2

#### `GET /api/recommendations`
- **Access:** Protected (`protect` + `authorize('student')`). Derives student identity exclusively from `req.user.id`. Read-only `GET` endpoint (no CSRF required).
- **Query Params:** `limit?` (integer `1..50`, default `10`). Unexpected query parameters (such as `studentId` or `weights`) and invalid `limit` values return `400 VALIDATION_ERROR`. Uses bounded `limit` rather than pagination at current scale.
- **Success (`200 OK`):** `{ "success": true, "message": "Personalized recommendations retrieved.", "data": { "recommendations": [...], "meta": { "limit", "count", "totalEligible" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (instructor/admin), `404 USER_NOT_FOUND`
- **Frontend Consumer:** `recommendationService.getRecommendations` (`RecommendationsPage` with `limit` selector, `AbortController`, expandable explainability, and cold-start notice).

### Progress Tracking (`/api/progress`) — Phase 9 Task 1

#### `GET /api/progress`
- **Access:** Protected (`protect` + `authorize('student')`). Scoped strictly to `student: req.user.id`.
- **Query Params:** `page?` (`1..1000`, default `1`), `limit?` (`1..50`, default `12`)
- **Success (`200 OK`):** `{ "success": true, "message": "Progress summaries retrieved.", "data": { "progress": [...], "pagination": { "page", "limit", "totalItems", "totalPages", "hasNextPage", "hasPrevPage" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

#### `GET /api/progress/:courseId`
- **Access:** Protected (`protect` + `authorize('student')`). Requires an existing `Enrollment` for `(req.user.id, courseId)`.
- **Success (`200 OK`):** `{ "success": true, "message": "Course progress retrieved.", "data": { "progress": { "_id", "student", "course", "enrollment", "completedLessonIds", "uniqueCompletedLessons", "totalLessonsSnapshot", "progressPercentage", "lastCompletedAt" } } }` (returns a derived `0%` representation when enrolled with no completed lessons yet).
- **Errors:** `400 VALIDATION_ERROR` (invalid `courseId`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 COURSE_NOT_FOUND`, `404 ENROLLMENT_NOT_FOUND`
- **Frontend Consumer:** `progressService.getCourseProgress` (`CourseDetailsPage` for enrolled students only).

#### `POST /api/progress/:courseId/lessons/:lessonId/complete`
- **Access:** Protected (`csrfProtection` + `protect` + `authorize('student')`). Rejects any unexpected request body fields (`400 VALIDATION_ERROR`).
- **Behavior:** Requires an existing non-dropped `Enrollment` (`404 ENROLLMENT_NOT_FOUND` / `409 ENROLLMENT_DROPPED`) and verifies `lessonId` belongs to `Course.lessons` (`404 LESSON_NOT_FOUND`). Atomically upserts `Progress` via `$addToSet`, recalculates `(uniqueCompletedLessons / totalLessons) × 100` (capped at `100`, `0` for zero-lesson courses), and synchronizes `Enrollment.progressPercentage`, `Enrollment.lastAccessedAt`, and `Enrollment.status = 'completed'` + `completedAt` at `100%`. Idempotent on repeated completion (`alreadyCompleted: true`).
- **Success (`200 OK`):** `{ "success": true, "message": "Lesson marked as completed." | "Lesson was already marked as completed.", "data": { "alreadyCompleted": Boolean, "progress": { ... } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (non-student or CSRF), `404 COURSE_NOT_FOUND`, `404 ENROLLMENT_NOT_FOUND`, `404 LESSON_NOT_FOUND`, `409 ENROLLMENT_DROPPED`
- **Frontend Consumer:** `progressService.completeLesson` (`CourseDetailsPage` syllabus `Mark Complete` action).

### Future Endpoint Groups (Not Implemented Yet)
- **Reviews & Admin Analytics:** Planned for Phase 10+
