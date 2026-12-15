# Authentication and Authorization

> **Status:** Security Controls Foundation Implemented (Auth & RBAC Pending Phase 5)  
> **Last Updated:** 2026-12-16

---

## 1. Authentication Mechanism
- **Strategy:** *TBD (e.g., JWT, Session Cookies, OAuth)*
- **Password Hashing:** *TBD*
- **Token Lifecycle (Access / Refresh):** *TBD*

---

## 2. Authentication Flows
*Step-by-step documentation for registration, login, logout, token refresh, and session validation will be added here as implemented.*

---

## 3. Authorization & Role-Based Access Control (RBAC)
*User roles (e.g., Student, Instructor, Admin), permission matrix, and route-protection middleware will be documented here.*

| Role | Permissions | Status |
| :--- | :--- | :--- |
| *TBD* | — | Not Implemented |

---

## 4. Security Controls
Implemented in Phase 3:
- **Helmet (`server/middleware/security.js`):** Sets HTTP security headers (`X-Content-Type-Options: nosniff`, `Content-Security-Policy` with `defaultSrc: 'self'`, `frameAncestors: 'none'`, `objectSrc: 'none'`, and environment-aware `upgradeInsecureRequests`; `crossOriginResourcePolicy: 'cross-origin'` for Vite dev compatibility).
- **CORS (`server/config/cors.js`):** Allowlists `env.clientOrigins` with `credentials: true` and rejects wildcard `*` or disallowed browser origins (`403 CORS_ORIGIN_DENIED`).
- **Rate Limiting (`server/middleware/rateLimiter.js`):** General `/api` rate limiter using `express-rate-limit` (`standardHeaders: true`, `legacyHeaders: false`).
- **Request & Cookie Parsing (`server/app.js`):** `express.json` / `express.urlencoded` with `10kb` limit and `cookie-parser` foundation (auth cookies themselves are deferred to Phase 5).
