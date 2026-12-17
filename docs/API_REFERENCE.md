# API Reference

> **Status:** Phase 5 Task 1 Authentication Endpoints Implemented (Health + Auth)  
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

### Authentication (`/api/auth`)

#### `POST /api/auth/register`
- **Access:** Public
- **Request Body:** `{ "name": "Akash Das", "email": "akash@example.com", "password": "Password123", "skillLevel?": "Beginner|Intermediate|Advanced", "interests?": ["MERN"] }`
- **Success (`201 Created`):** Sets `HttpOnly` JWT cookie (`auth_token`) and returns `{ "success": true, "message": "Registration successful.", "data": { "user": { "id", "name", "email", "role": "student", "skillLevel", "interests", "isActive", "createdAt" } } }`.
- **Errors:** `400 VALIDATION_ERROR` (with `error.details`), `409 EMAIL_ALREADY_EXISTS`.

#### `POST /api/auth/login`
- **Access:** Public
- **Request Body:** `{ "email": "akash@example.com", "password": "Password123" }`
- **Success (`200 OK`):** Sets `HttpOnly` JWT cookie (`auth_token`) and returns `{ "success": true, "message": "Login successful.", "data": { "user": { ... } } }`.
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`.

#### `POST /api/auth/logout`
- **Access:** Public
- **Success (`200 OK`):** Clears `auth_token` cookie and returns `{ "success": true, "message": "Logout successful.", "data": null }`.

### Future Endpoint Groups (Not Implemented Yet)
- **Current User / RBAC (`GET /api/auth/me`):** Planned for Phase 5 Task 2
- **Users & Profiles:** Planned for Phase 5
- **Courses & Content:** Planned for Phase 6
- **Enrollments:** Planned for Phase 7
- **Recommendations:** Planned for Phase 8
- **Progress Tracking:** Planned for Phase 9
