# Authentication and Authorization

> **Status:** Phase 11 Task 3 Security Audit Verified — Integrated Across Courses, Enrollments, Recommendations & Progress  
> **Last Updated:** 2026-12-18

---

## 1. Authentication Mechanism
- **Strategy:** Signed JWT (`HS256`) stored in an `HttpOnly` cookie (`auth_token` by default).
- **Password Hashing:** `bcrypt` (`server/utils/password.js`) with configurable `BCRYPT_SALT_ROUNDS` (`12` default in dev/prod, `4` in `test`).
- **Password Policy (`server/utils/passwordPolicy.js`):** Minimum `12` characters (max `128`), requires uppercase, lowercase, number, special character, `confirmPassword` equality, and rejects blocklisted common passwords.
- **Token Lifecycle (`server/utils/token.js`):**
  - Claims: `{ sub: String(user._id), role: user.role, tv: user.tokenVersion }`
  - Expiration: `JWT_EXPIRES_IN` (default `'7d'`); `SESSION_IDLE_TIMEOUT_MS` (`1800000` ms)
  - Server-Side Revocation: `logout` increments `User.tokenVersion` (`$inc: { tokenVersion: 1 }`), revoking **all** active sessions for that user (not per-device).
- **CSRF Protection (`server/middleware/csrfMiddleware.js`):** Double-submit cookie (`csrf_token`, `httpOnly: false`, `SameSite`, `Secure` in prod) matched against `X-CSRF-Token` header via `crypto.timingSafeEqual` on `POST`/`PUT`/`PATCH`/`DELETE`.
- **Login Abuse Protection (`server/middleware/loginThrottle.js`):** Tracks failed logins by IP and normalized email (`5` attempts per `15` min window) with progressive bounded delay and `429 LOGIN_THROTTLED` + `Retry-After` (in-memory single-instance store; multi-instance production requires Redis).
- **Security Logging (`server/utils/securityLogger.js`):** Structured JSON logs (`AUTH_REGISTER_SUCCESS`, `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILURE`, `AUTH_LOGIN_THROTTLED`, `AUTH_LOGOUT`, `AUTH_SESSION_REVOKED`, `AUTH_CSRF_REJECTED`) with strict redaction of passwords, hashes, tokens, cookies, and `Authorization` headers.
- **Terms & Privacy Consent:** Registration requires explicit `acceptedTerms: true` (unchecked by default on UI) and persists `termsAcceptedAt` + `policyVersion` (`2026-12-v1`). Legal policy text content is a technical placeholder.
- **Deferred Functionality:** OAuth (Google/GitHub), TOTP/SMS MFA, passkeys/WebAuthn, CAPTCHA, email/phone OTP, forgot/reset-password delivery workflows (requires email-provider configuration), active-device/session management, security alert emails/SMS, full account deletion, and feature-specific resource ownership checks (Phases 6–9) remain deferred.
- **Deployment Follow-Ups:** Production Vercel/Render cross-origin HTTPS cookie compatibility and multi-instance Redis store for `loginThrottle` remain deployment-dependent verification items.
- **Cookie Attributes (`server/utils/cookie.js`):** `httpOnly: true`, `secure: COOKIE_SECURE` (`true` by default in production), `sameSite: COOKIE_SAME_SITE` (`'lax'` default), `path: '/'`, `maxAge: COOKIE_MAX_AGE_MS` (`604800000` ms).

---

## 2. Authentication Flows (Implemented in Task 1)
1. **Registration (`POST /api/auth/register`):**
   - Validates `name`, `email`, strong `password` (min 8 chars, upper + lower + digit), and optional `skillLevel` / `interests` via `express-validator` (`server/validators/authValidator.js`).
   - Normalizes email to lowercase, rejects duplicates with `409 EMAIL_ALREADY_EXISTS`, hashes password with `bcrypt`, and hardcodes `role: 'student'` (prevents mass-assignment privilege escalation).
   - Signs JWT, sets HTTP-only cookie, and returns `201` with safe user fields (`passwordHash` never returned).
2. **Login (`POST /api/auth/login`):**
   - Queries `User.findOne({ email }).select('+passwordHash')` and compares via `bcrypt.compare`.
   - Returns identical generic `401 INVALID_CREDENTIALS` (`"Invalid email or password."`) for unknown accounts, inactive accounts, or wrong passwords.
   - Signs JWT, sets HTTP-only cookie, and returns `200` with safe user fields.
3. **Logout (`POST /api/auth/logout`):**
   - Clears the auth cookie using matching `httpOnly`, `secure`, `sameSite`, and `path` attributes and returns `200`.

4. **Current User (`GET /api/auth/me`):**
   - Protected by `protect` middleware; returns `200` with `{ success: true, message: "Authenticated user retrieved.", data: { user: req.user } }`.
   - Reflects the user's current database status and role (not stale JWT role claims) and never exposes `passwordHash`.

---

## 3. Authorization & Role-Based Access Control (RBAC)
Implemented in `server/middleware/authMiddleware.js`:
- **`protect` Middleware:**
  - Extracts JWT from `req.cookies[env.cookieName]` (with `Authorization: Bearer <token>` fallback when cookie is absent).
  - Verifies HS256 signature, expiration, and required claims (`sub` valid `ObjectId`, `role` in `ALLOWED_ROLES`).
  - Loads the user via `getAuthenticatedUserById(decoded.sub)` (`User.findById`), rejecting missing or inactive (`isActive: false`) accounts with `401 UNAUTHORIZED`.
  - Attaches trusted DB user (`formatSafeUser`) to `req.user`; ignores any client-supplied role headers or body fields.
- **`authorize(...allowedRoles)` Middleware:**
  - Validates permitted roles (`student`, `instructor`, `admin`) at middleware registration time (throws on empty or invalid roles).
  - Returns `401 UNAUTHORIZED` if `req.user` is missing, and `403 FORBIDDEN` if `req.user.role` is not in `allowedRoles`.

| Role | Scope / Status |
| :--- | :--- |
| `student` | Default public registration role; permitted on `student` routes |
| `instructor` | Elevated role (non-public); permitted on `instructor` routes |
| `admin` | Administrative role (non-public); permitted on `admin` routes |

*Course Management Authorization (Phase 6 Task 1):* `/api/courses/manage`, `POST /api/courses`, `PATCH /api/courses/:id*`, and `DELETE /api/courses/:id` require `protect` + `authorize('instructor', 'admin')` (and `csrfProtection` on mutations). Instructors may only view/modify courses where `course.instructor === req.user.id`; admins may manage all courses. Public `GET /api/courses`, `GET /api/courses/:id`, and `GET /api/categories` are public read-only endpoints (returning published courses / active categories only).

*Enrollment Authorization (Phase 7 Task 1):* `POST /api/enrollments`, `GET /api/enrollments`, and `GET /api/enrollments/:id` require `protect` + `authorize('student')` (plus `csrfProtection` on `POST`). Student identity is taken strictly from `req.user.id`, unexpected body fields are rejected, and individual enrollment retrieval enforces `{ _id, student: req.user.id }` ownership (`404 ENROLLMENT_NOT_FOUND` otherwise).

*Recommendation Authorization (Phase 8 Task 2):* `GET /api/recommendations` requires `protect` + `authorize('student')` (instructors and admins receive `403 FORBIDDEN`). Student identity comes strictly from `req.user.id`; unexpected query parameters are rejected. Route-specific policies for Progress will be wired in Phase 9.

### Development-Only Instructor Setup Utility (`server/scripts/promoteInstructor.js`)
- **Purpose:** Local development CLI to promote a normally registered `student` test account to `instructor` for manual Course API/UI verification without exposing any public role-promotion HTTP endpoint.
- **Prerequisites:** `NODE_ENV=development` in `server/.env`, valid `MONGODB_URI`, and an existing registered `student` account.
- **Command Syntax:**
  - From repo root: `node server/scripts/promoteInstructor.js --email=<registered-email> --confirm`
  - Or via npm script: `npm --prefix server run promote:instructor -- --email=<registered-email> --confirm`
- **Safeguards:** Refuses to run when `NODE_ENV !== 'development'`, requires `--confirm`, rejects arbitrary `--role` flags, never alters `admin` accounts, is idempotent for existing `instructor` accounts, preserves all other user fields, never logs secrets/hashes, and always closes the DB connection.

---

## 5. Frontend Authentication Integration (Phase 5 Task 3)
- **API Client & Service (`client/src/services/apiClient.js`, `client/src/services/authService.js`):**
  - Uses `VITE_API_BASE_URL` with `withCredentials: true` so the browser sends and receives the `HttpOnly` JWT cookie automatically. No tokens are stored in `localStorage` or `sessionStorage`.
- **State & Session Restoration (`client/src/context/AuthContext.jsx`):**
  - Exposes `{ user, isAuthenticated, isLoading, error, role, isAuthImplemented, login, register, logout, refreshUser, clearError }`.
  - Calls `GET /api/auth/me` once on app mount (`initializedRef` + sequence guard `requestSeqRef` to prevent duplicate init calls or race conditions). Treats `401` as a normal unauthenticated guest session while surfacing network/server errors.
  - `logout()` calls `POST /api/auth/logout` and always clears `user` state reliably.
- **Pages & Route Guards (`LoginPage`, `RegisterPage`, `ProtectedRoute`, `AppRouter`):**
  - `LoginPage` (`POST /api/auth/login`) and `RegisterPage` (`POST /api/auth/register`) perform client validation, show loading/error states, prevent duplicate submits, and redirect upon success. `LoginPage` validates `location.state?.from` (`getSafeRedirectPath`) to allow relative in-app paths only and prevent open redirects (used by `ProtectedRoute` and guest enrollment redirects from `CourseDetailsPage`).
  - `ProtectedRoute` waits for `isLoading` before redirecting unauthenticated users to `/login` (preserving `state.from`), enforces `allowedRoles={['student']}` for `/my-courses` (`MyCoursesPage`) and `/recommendations` (`RecommendationsPage`), enforces `allowedRoles={['instructor', 'admin']}` for `/manage/courses*` (`ManageCoursesPage`, `ManageCourseFormPage`), and enforces `allowedRoles={['admin']}` for `/admin`.
  - `Navbar` and `Sidebar` render role-appropriate links (`My Courses` and `Recommendations` for `student` only, `Manage Courses` for `instructor` and `admin`, `Admin Dashboard` for `admin` only) and working logout navigation to `/`. Backend RBAC and ownership checks remain authoritative.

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

---

## 6. Development-Only Admin Promotion Utility (`server/scripts/promoteAdmin.js`)
- **Purpose:** Safely promotes an existing, active registered account to `admin` for development verification without creating a new user or modifying passwords/profiles.
- **Safeguards:** Restricted to `NODE_ENV=development`, requires explicit `--confirm`, validates email format, verifies the account exists and has `isActive !== false`, rejects arbitrary `--role` flags, and always closes the MongoDB connection in `finally`.
- **Execution Command:**
  ```powershell
  npm --prefix server run promote:admin -- --email=<target-email> --confirm
  ```
  *(Or via environment variable `PROMOTE_ADMIN_EMAIL=<target-email>` with `--confirm`.)*
- **Rollback Procedure (Restore Previous Role):**
  - Record the `previousRole` printed in the JSON output (e.g. `instructor` or `student`).
  - To restore `instructor` (or `student`) in development without modifying any other fields:
    ```powershell
    node --input-type=module -e "import { connectDatabase, disconnectDatabase } from './server/config/database.js'; import User from './server/models/User.js'; await connectDatabase(); try { const u = await User.findOne({ email: '<target-email>' }); if (u) { u.role = '<previousRole>'; await u.save(); } } finally { await disconnectDatabase(); }"
    ```

---

## 7. Security Audit Verification Summary (Phase 11 Task 3)
- **Automated Coverage (`16/16` suites, `149/149` tests passing):** Verified `HS256`-only JWT enforcement (including `alg: none` rejection), `tokenVersion` revocation, DB-authoritative user status/role checks, `POST /api/auth/logout` and mutation CSRF enforcement, `PATCH /api/courses/:id` `ALLOWED_UPDATE_FIELDS` tampering resistance, NoSQL `$gt`/`$ne` operator injection blocking, login throttle account reset, and stack-trace non-disclosure.
- **Deployment Checks Remaining:** Cross-origin HTTPS cookie attributes (`SameSite=None; Secure=true`) and Redis-backed rate limiting for multi-instance production (`LIMIT-003`, `LIMIT-005`) remain deferred to Phase 12 / production deployment.
