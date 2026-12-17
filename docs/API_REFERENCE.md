# API Reference

> **Status:** Phase 5 Complete (Health + Full-Stack Auth Integrated)  
> **Last Updated:** 2026-12-17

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
- **Users & Profiles:** Planned for Phase 5
- **Courses & Content:** Planned for Phase 6
- **Enrollments:** Planned for Phase 7
- **Recommendations:** Planned for Phase 8
- **Progress Tracking:** Planned for Phase 9
