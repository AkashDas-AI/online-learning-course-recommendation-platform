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
- **Helmet (`server/middleware/security.js`):** Sets HTTP security headers (`X-Content-Type-Options: nosniff`, `Content-Security-Policy` with `defaultSrc: 'self'`, `frameAncestors: 'none'`, `objectSrc: 'none'`, and environment-aware `upgradeInsecureRequests`; and Helmet's default `Cross-Origin-Resource-Policy: same-origin`).
  - *CORP Security Review Decision:* Removed the earlier global `crossOriginResourcePolicy: { policy: 'cross-origin' }` override. Because the React/Vite client communicates with the Express backend exclusively via CORS-governed XHR/fetch requests (Axios) rather than no-cors subresource embeds (`<img>`/`<script>`), `same-origin` does not interfere with API calls while preventing third-party sites from embedding backend responses. If future phases serve static media directly from Express to a cross-origin frontend, `cross-origin` should be scoped solely to that static route.
- **CORS (`server/config/cors.js`):** Allowlists `env.clientOrigins` with `credentials: true` and rejects wildcard `*` or disallowed browser origins (`403 CORS_ORIGIN_DENIED`).
- **Rate Limiting (`server/middleware/rateLimiter.js`):** General `/api` rate limiter using `express-rate-limit` (`standardHeaders: true`, `legacyHeaders: false`).
- **Request & Cookie Parsing (`server/app.js`):** `express.json` / `express.urlencoded` with `10kb` limit and `cookie-parser` foundation (auth cookies themselves are deferred to Phase 5).
