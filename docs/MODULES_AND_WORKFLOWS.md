# Modules and Workflows

> **Status:** Phases 2–10 Complete; Phase 11 Tasks 1–2 Verified  
> **Last Updated:** 2026-12-18

---

## 1. Backend Modules (`server/`)

| Module | Path | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| `env` | `config/env.js` | Loads `.env` and validates `NODE_ENV`, `PORT`, `CLIENT_URL`, and rate-limit settings | Implemented |
| `corsMiddleware` | `config/cors.js` | Credentialed CORS allowlist from `env.clientOrigins` | Implemented |
| `helmetMiddleware` | `middleware/security.js` | Helmet HTTP security headers and CSP configuration | Implemented |
| `apiRateLimiter` | `middleware/rateLimiter.js` | General `/api` rate limiter using `express-rate-limit` | Implemented |
| `notFoundHandler` | `middleware/notFound.js` | Standardized 404 JSON response for unmatched routes | Implemented |
| `errorHandler` | `middleware/errorHandler.js` | Centralized error formatter (JSON syntax, CORS, `ApiError`, `500`) | Implemented |
| `ApiError` | `utils/ApiError.js` | Operational error class with `statusCode` and `code` | Implemented |
| `healthController` | `controllers/healthController.js` | `GET /api/health` operational status & dynamic ISO timestamp | Implemented |
| `apiRouter` / `healthRoutes` | `routes/index.js`, `routes/healthRoutes.js` | Centralized `/api` route mounting | Implemented |
| `database` | `config/database.js` | Mongoose 8 connection, optional `DNS_SERVERS`, deduplication, graceful disconnect | Implemented |
| `models` | `models/*.js`, `models/index.js` | `User`, `Category`, `Course`, `Enrollment`, `Progress`, `Review` Mongoose schemas | Implemented |
| `authMiddleware` | `middleware/authMiddleware.js` | `protect` JWT verification + DB user check and `authorize(...roles)` RBAC guard | Implemented (Task 2) |
| `authService`, `authController`, `authRoutes`, `authValidator` | `services/authService.js`, `controllers/authController.js`, `routes/authRoutes.js`, `validators/authValidator.js` | Student registration, login, logout, and `GET /api/auth/me` with bcrypt + HTTP-only JWT cookies | Implemented (Tasks 1–2) |
| `validateRequest`, `password`, `passwordPolicy`, `token`, `cookie`, `securityLogger` | `middleware/validateRequest.js`, `utils/*.js` | Request validation, bcrypt (12 rounds), 12-char password policy + blocklist, HS256 JWT (`tv`), cookies, redacted security logger | Implemented (Tasks 1–4) |
| `csrfProtection`, `loginThrottleMiddleware`, `noStoreHeaders` | `middleware/csrfMiddleware.js`, `middleware/loginThrottle.js`, `middleware/cacheControl.js` | Double-submit CSRF protection, failed-login throttling (5/15m), `no-store` cache headers | Implemented (Task 4) |
| `categoryService`, `categoryController`, `categoryRoutes` | `services/categoryService.js`, `controllers/categoryController.js`, `routes/categoryRoutes.js` | Public `GET /api/categories` aggregation returning active categories with `publishedCourseCount` | Implemented (Phase 8 Data Readiness Task 2) |
| `courseService`, `courseController`, `courseRoutes`, `courseValidator` | `services/courseService.js`, `controllers/courseController.js`, `routes/courseRoutes.js`, `validators/courseValidator.js` | Public published-course browsing/search/pagination & RBAC/ownership-enforced course management | Implemented (Phase 6 Task 1) |
| `enrollmentService`, `enrollmentController`, `enrollmentRoutes`, `enrollmentValidator` | `services/enrollmentService.js`, `controllers/enrollmentController.js`, `routes/enrollmentRoutes.js`, `validators/enrollmentValidator.js` | Student-only enrollment creation, list/detail retrieval, duplicate-key (`11000`) & ownership enforcement | Implemented (Phase 7 Task 1) |
| `recommendationService`, `recommendationController`, `recommendationRoutes`, `recommendationValidator` | `services/recommendationService.js`, `controllers/recommendationController.js`, `routes/recommendationRoutes.js`, `validators/recommendationValidator.js` | Weighted personalized scoring (`R = 0.40I + 0.25S + 0.20C + 0.15T`), cold-start fallback, explainability, and student-only `GET /api/recommendations` | Implemented (Phase 8 Tasks 1–2) |
| `progressService`, `progressController`, `progressRoutes`, `progressValidator` | `services/progressService.js`, `controllers/progressController.js`, `routes/progressRoutes.js`, `validators/progressValidator.js` | Student-only lesson completion, atomic `$addToSet` progress calculation, and `Enrollment` completion synchronization | Implemented (Phase 9 Task 1) |
| Feature Services & Routes | `services/`, `controllers/`, `routes/` | Reviews & Admin Analytics (Phase 10+) | Pending |

---

## 2. Frontend Modules & Components (`client/src/`)

### Routing & Layouts
| Module | Path | Responsibility |
| :--- | :--- | :--- |
| `AppRouter` | `src/routes/AppRouter.jsx` | Centralized React Router DOM route map for public, auth, student, admin, and 404 routes |
| `ProtectedRoute` | `src/routes/ProtectedRoute.jsx` | Waits for `isLoading`, redirects unauthenticated users to `/login` preserving destination, enforces `allowedRoles` |
| `MainLayout` | `src/layouts/MainLayout.jsx` | Public shell with `Navbar`, `<Outlet />`, and `Footer` |
| `AuthLayout` | `src/layouts/AuthLayout.jsx` | Centered card layout for `LoginPage` and `RegisterPage` |
| `DashboardLayout` | `src/layouts/DashboardLayout.jsx` | Authenticated workspace shell with `Navbar`, responsive `Sidebar`, and `<Outlet />` |

### Pages (`src/pages/`)
| Page | Route | Data Source | Status |
| :--- | :--- | :--- | :--- |
| `HomePage` | `/` | Live `GET /api/courses` (`sort: popular`, `limit: 3`) & `GET /api/categories` via `courseService` | Implemented (Data Readiness Task 3) |
| `CoursesPage` | `/courses` | Live `GET /api/courses` & `GET /api/categories` via `courseService` (debounced search, category/level/sort, pagination) | Implemented (Phase 6 Task 2 & Data Readiness Task 2) |
| `CourseDetailsPage` | `/courses/:id` | Live `GET /api/courses/:id`, student enrollment status & `POST /api/enrollments`, plus student `GET /api/progress/:courseId` & lesson completion | Implemented (Phases 6, 7 & Phase 9 Task 2) |
| `LoginPage` | `/login` | Live `POST /api/auth/login` via `AuthContext` | Implemented (Phase 5) |
| `RegisterPage` | `/register` | Live `POST /api/auth/register` via `AuthContext` | Implemented (Phase 5) |
| `DashboardPage` | `/dashboard` | Live `GET /api/enrollments`, `GET /api/progress`, & `GET /api/recommendations` via services (real KPIs & recent activity from `lastCompletedAt`/`lastAccessedAt`) | Implemented (Phase 8 Task 4 & Phase 9 Task 4) |
| `RecommendationsPage` | `/recommendations` | Live `GET /api/recommendations` via `recommendationService` (match score, expandable breakdown/reasons, cold-start, limit selector) | Implemented (Phase 8 Task 3) |
| `MyCoursesPage` | `/my-courses` | Live `GET /api/enrollments` via `enrollmentService` (status tabs, pagination, authoritative badges) | Implemented (Phase 7 Task 3) |
| `ProgressPage` | `/progress` | Live `GET /api/progress` via `progressService` (+ `GET /api/enrollments` for 0% unstarted courses, student-only route) | Implemented (Phase 9 Task 3) |
| `ManageCoursesPage` | `/manage/courses` | Live `GET /api/courses/manage`, publish/unpublish, delete | Implemented (Phase 6 Task 3) |
| `ManageCourseFormPage` | `/manage/courses/new`, `/manage/courses/:id/edit` | Live `POST /api/courses`, `GET /api/courses/manage/:id`, `PATCH /api/courses/:id`, & `GET /api/categories` dropdown | Implemented (Phase 6 Task 3 & Data Readiness Task 2) |
| `AdminDashboardPage` | `/admin` | Live `GET /api/courses/manage` (total, published, draft, recent courses, level breakdown) & `GET /api/categories` (admin-only) | Implemented (Phase 10 Task 1) |
| `NotFoundPage` | `*` | Static 404 view | Implemented |

### Reusable Components (`src/components/`)
- **Common (`common/`):** `Icons`, `Button` (`aria-busy`), `Input` (`useId`, `role="alert"`), `PasswordInput`, `Card`, `Badge`, `Loader` (`aria-live="polite"`), `EmptyState`, `ErrorState`, `Modal` (`max-h-[90vh]` responsive scroll, `Tab`/`Shift+Tab` focus containment & focus restoration), `Pagination` (`ariaLabel`)
- **Layout (`layout/`):** `Navbar` (mobile menu + `Escape` / `aria-controls` + `768px` truncation), `Footer`, `Sidebar` (`max-w-[85vw]` mobile drawer + `Escape` close + student-only filtering for `Recommendations`, `My Courses`, and `Progress`)
- **Courses (`courses/`):** `CourseCard`, `CourseGrid`, `CourseSearch`, `CourseFilters`, `CourseCategoryDisplay`, `LessonEditor`, `EnrollmentCard`, `RecommendationCard`
- **Dashboard (`dashboard/`):** `StatisticsCard`, `ProgressCard`, `RecommendationCard`, `RecentLearningActivity`

### Services, Context, Hooks & Utilities
- `src/services/apiClient.js`, `src/services/authService.js`, `src/services/courseService.js`, `src/services/enrollmentService.js`, `src/services/progressService.js` & `src/services/recommendationService.js`: Centralized Axios instance (`VITE_API_BASE_URL`, `withCredentials: true`, in-memory `X-CSRF-Token`), auth calls, public & managed course calls, student enrollment calls, student progress calls (`getMyProgress`, `getCourseProgress`, `completeLesson`), and student recommendation calls (`getRecommendations`).
- `src/context/AuthContext.jsx` & `src/hooks/useAuth.js`: Full authentication state, session restoration via `GET /api/auth/me`, and `login`/`register`/`logout`/`refreshUser` actions (`isAuthImplemented: true`).
- `src/utils/formatters.js`: `calculateProgressPercent`, `formatDurationHours`, `getInitials`.
- `src/constants/routes.js` & `src/constants/mockData.js`: Route constants and clearly marked frontend-only mock data.
