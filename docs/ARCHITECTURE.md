# System Architecture

> **Status:** Phase 8 Complete — Auth, Courses, Categories, Enrollments & Recommendations Integrated (Progress Pending Phase 9)  
> **Last Updated:** 2026-12-17

---

## 1. High-Level Architecture
The project follows a decoupled MERN stack architecture where the React + Vite frontend (`client/`) communicates with the Node.js + Express backend (`server/`) exclusively via RESTful HTTP APIs. The frontend never connects directly to MongoDB.

```text
[ React + Vite Client (client/) ]  <-- REST API (Axios) -->  [ Express API Server (server/) ]  <-- Mongoose ODM -->  [ MongoDB Atlas ]
```

---

## 2. Frontend & Backend Connection
- **Transport Protocol:** HTTP / REST (`application/json`)
- **API Base Path:** Configured via `VITE_API_BASE_URL` (defaults to `http://localhost:5000/api`) in `client/src/services/apiClient.js`.
- **Credential Handling:** `withCredentials: true` enabled on the centralized Axios client for future HTTP-only cookie authentication (Phase 5).
- **Error Normalization:** Axios response interceptor normalizes HTTP/network errors into `{ status, message, data }`.
- **Current State:** Express application (`server/app.js`), middleware pipeline, `GET /api/health`, `/api/auth` (`register`, `login`, `logout`, `me`), `/api/courses` (public & instructor/admin management), `/api/categories` (public active categories with published counts), `/api/enrollments` (student-only), `/api/recommendations` (student-only weighted scoring), `protect` and `authorize` RBAC middleware (`server/middleware/authMiddleware.js`), environment validation (`server/config/env.js`), MongoDB connection lifecycle (`server/config/database.js`, `server/server.js`), all 6 Mongoose models (`server/models/`), and live frontend integrations (`AuthContext`, `HomePage`, `CoursesPage`, `CourseDetailsPage`, `ManageCoursesPage`, `ManageCourseFormPage`, `MyCoursesPage`, `RecommendationsPage`, `DashboardPage`) are implemented. Progress tracking (`ProgressPage` and `DashboardPage` progress/activity placeholders) remains planned for Phase 9, and `AdminDashboardPage` remains a Phase 10 mock preview.

### Backend Bootstrap & Startup Lifecycle
- `server/config/env.js`: Loads `.env` via `dotenv`, validates `NODE_ENV`, `PORT` (`1..65535`), `CLIENT_URL`, rate-limit values, `MONGODB_URI` (required in `development`/`production`, optional `null` in `test`; must use `mongodb://` or `mongodb+srv://`), and MongoDB timeout settings.
- `server/config/database.js`: Exports `connectDatabase`, `disconnectDatabase`, and `getDatabaseState` using Mongoose 8, deduplicating concurrent connections and never logging credentials.
- `server/config/cors.js`: Configures `cors` with `credentials: true` and origin allowlisting from `env.clientOrigins`.
### Middleware Architecture & Pipeline Ordering (`server/app.js`)
1. `helmetMiddleware` — HTTP security headers first.
2. `corsMiddleware` — Origin allowlist and credential support (`withCredentials: true` on `client/src/services/apiClient.js`).
3. `express.json({ limit: '10kb' })` & `express.urlencoded({ extended: true, limit: '10kb' })` — Bounded request body parsing.
4. `cookieParser()` — Cookie parsing foundation.
5. `apiRateLimiter` — General `/api` rate limiting (`RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`).
6. `apiRouter` (`/api`) — Centralized API router (`GET /api/health`).
7. `notFoundHandler` — Standardized `404 ROUTE_NOT_FOUND` JSON response.
8. `errorHandler` — Centralized error handler (malformed JSON, CORS rejections, `ApiError`, unexpected `500` errors with `res.headersSent` delegation).

### Frontend / Backend API Compatibility
`client/src/services/apiClient.js` targets `VITE_API_BASE_URL` (`http://localhost:5000/api`) with `withCredentials: true` and extracts `error.response?.data?.message`, matching the backend `/api` prefix, credentialed CORS policy, and `{ success: false, message, error: { code } }` error contract.
- `server/server.js`: Exports `startServer` and `createShutdownHandler`. Connects to MongoDB via `connectDatabase()` *before* `server.listen()`. If database connection fails, HTTP listening does not start and the process exits with code `1`. On `SIGINT`/`SIGTERM`, closes the HTTP server first and then safely disconnects MongoDB with a 10s force-exit timer.
- `server/app.js`: Remains decoupled from database startup so Supertest suites can import `app` without requiring a live MongoDB connection.

---

## 3. Data Flow (Client ↔ Server ↔ Database)
*Step-by-step trace of how requests travel from UI interactions through API routes, middleware, controllers/services, and database queries, and how responses flow back to client state.*

### Standard Request Lifecycle
1. **Client Action:** *TBD*
2. **API Request & Middleware:** *TBD*
3. **Business Logic / Service Layer:** *TBD*
4. **Database Operation:** *TBD*
5. **Response & State Update:** *TBD*

---

## 4. Directory & Layer Structure

```text
ONLINE-LEARNING-COURSE-RECOMMENDATION-PLATFORM/
├── client/                         # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   ├── courses/
│   │   │   └── dashboard/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── tests/
│   │   └── utils/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│   (plus src/main.jsx and src/App.jsx)
├── server/                         # Node.js + Express backend
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│   (plus src/main.jsx and src/App.jsx)
├── docs/                           # Technical documentation (12 .md files)
├── .editorconfig
├── .gitattributes
├── .gitignore
├── LICENSE
├── package.json
└── README.md
```
