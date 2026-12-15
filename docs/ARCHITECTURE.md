# System Architecture

> **Status:** Phase 3 Backend Middleware & API Foundation Implemented (Database Pending Phase 4)  
> **Last Updated:** 2026-12-16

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
- **Current State:** Express application bootstrap (`server/app.js`, `server/server.js`), environment validation (`server/config/env.js`), and CORS (`server/config/cors.js`) are implemented. Routes, security/error middleware, health-check endpoints, and MongoDB connection remain planned for Phase 3 Task 2 and Phase 4+; frontend pages still render from `client/src/constants/mockData.js`.

### Backend Bootstrap & Startup Lifecycle (Phase 3 Task 1)
- `server/config/env.js`: Loads `.env` via `dotenv`, validates `NODE_ENV`, `PORT` (integer `1..65535`), and `CLIENT_URL` (rejecting `*` and requiring explicit origins in `production`), and exports a frozen `env` object.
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
- `server/server.js`: Wraps `app` in `http.createServer`, binds to `env.port`, handles startup `error` events (`EADDRINUSE`, `EACCES`), and implements graceful `SIGINT`/`SIGTERM` shutdown with a 10s force-exit timeout. Does not depend on MongoDB.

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
