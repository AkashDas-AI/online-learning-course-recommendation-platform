# Modules and Workflows

> **Status:** Phase 2 Frontend, Phase 3 Backend Foundation & Phase 4 Database/Models Implemented (Auth & Feature APIs Pending Phase 5+)  
> **Last Updated:** 2026-12-17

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
| `validateRequest`, `password`, `token`, `cookie` | `middleware/validateRequest.js`, `utils/password.js`, `utils/token.js`, `utils/cookie.js` | Express-validator error formatting, bcrypt helpers, HS256 JWT, and cookie helpers | Implemented (Task 1) |
| Feature Services & Routes | `services/`, `controllers/`, `routes/` | Auth Guard/RBAC (Phase 5 Task 2), Courses, Enrollments, Recommendations, Progress | Pending Phase 5.2–9 |

---

## 2. Frontend Modules & Components (`client/src/`)

### Routing & Layouts
| Module | Path | Responsibility |
| :--- | :--- | :--- |
| `AppRouter` | `src/routes/AppRouter.jsx` | Centralized React Router DOM route map for public, auth, student, admin, and 404 routes |
| `ProtectedRoutePlaceholder` | `src/routes/ProtectedRoutePlaceholder.jsx` | Placeholder route wrapper to be replaced with JWT/role guards in Phase 5 |
| `MainLayout` | `src/layouts/MainLayout.jsx` | Public shell with `Navbar`, `<Outlet />`, and `Footer` |
| `AuthLayout` | `src/layouts/AuthLayout.jsx` | Centered card layout for `LoginPage` and `RegisterPage` |
| `DashboardLayout` | `src/layouts/DashboardLayout.jsx` | Authenticated workspace shell with `Navbar`, responsive `Sidebar`, and `<Outlet />` |

### Pages (`src/pages/`)
| Page | Route | Data Source | Status |
| :--- | :--- | :--- | :--- |
| `HomePage` | `/` | Frontend mock data | Implemented (UI Preview) |
| `CoursesPage` | `/courses` | Frontend mock data (client-side search/filter/sort) | Implemented (UI Preview) |
| `CourseDetailsPage` | `/courses/:id` | Frontend mock data + enrollment modal placeholder | Implemented (UI Preview) |
| `LoginPage` | `/login` | Local form state placeholder | Implemented (Auth Pending Phase 5) |
| `RegisterPage` | `/register` | Local form state placeholder | Implemented (Auth Pending Phase 5) |
| `DashboardPage` | `/dashboard` | Frontend mock data | Implemented (UI Preview) |
| `RecommendationsPage` | `/recommendations` | Frontend mock data | Implemented (UI Preview) |
| `MyCoursesPage` | `/my-courses` | Frontend mock data | Implemented (UI Preview) |
| `ProgressPage` | `/progress` | Frontend mock data | Implemented (UI Preview) |
| `AdminDashboardPage` | `/admin` | Frontend mock data | Implemented (UI Preview) |
| `NotFoundPage` | `*` | Static 404 view | Implemented |

### Reusable Components (`src/components/`)
- **Common (`common/`):** `Icons`, `Button`, `Input`, `Card`, `Badge`, `Loader`, `EmptyState`, `ErrorState`, `Modal`
- **Layout (`layout/`):** `Navbar`, `Footer`, `Sidebar`
- **Courses (`courses/`):** `CourseCard`, `CourseGrid`, `CourseSearch`, `CourseFilters`, `CourseCategoryDisplay`
- **Dashboard (`dashboard/`):** `StatisticsCard`, `ProgressCard`, `RecommendationCard`, `RecentLearningActivity`

### Services, Context, Hooks & Utilities
- `src/services/apiClient.js`: Centralized Axios instance with `VITE_API_BASE_URL`, `withCredentials: true`, and normalized error interceptor.
- `src/context/AuthContext.jsx` & `src/hooks/useAuth.js`: Context API foundation with non-authenticated placeholder state (`isAuthImplemented: false`) ready for Phase 5.
- `src/utils/formatters.js`: `calculateProgressPercent`, `formatDurationHours`, `getInitials`.
- `src/constants/routes.js` & `src/constants/mockData.js`: Route constants and clearly marked frontend-only mock data.
