# Dependencies and Configuration

> **Status:** Phase 12 Closure Handover — GitHub Actions CI Verified (No New Dependencies)  
> **Last Updated:** 2026-12-18

---

## 1. Runtime & Tooling Versions
- **Node.js:** `v22.23.2`
- **npm:** `12.0.2`
- **Module System:** ES Modules (`"type": "module"`) in both `client/package.json` and `server/package.json`

---

## 2. Backend Dependencies (`server/package.json`)

### Production Dependencies
| Package | Installed Version | Purpose |
| :--- | :--- | :--- |
| `bcrypt` | `5.1.1` | Password hashing |
| `cookie-parser` | `1.4.7` | HTTP cookie parsing |
| `cors` | `2.8.6` | Cross-Origin Resource Sharing middleware |
| `dotenv` | `16.6.1` | Environment variable loading from `.env` |
| `express` | `4.22.3` | Web framework and REST API routing |
| `express-rate-limit` | `7.5.1` | API rate limiting |
| `express-validator` | `7.3.2` | Request validation and sanitization |
| `helmet` | `8.3.1` | Security HTTP headers |
| `jsonwebtoken` | `9.0.3` | JWT generation and verification |
| `mongoose` | `8.24.15` | MongoDB ODM |

### Development Dependencies
| Package | Installed Version | Purpose |
| :--- | :--- | :--- |
| `jest` | `29.7.0` | Backend test runner |
| `nodemon` | `3.1.14` | Development auto-reload |
| `supertest` | `7.3.2` | HTTP endpoint integration testing |

---

## 3. Frontend Dependencies (`client/package.json`)

### Production Dependencies
| Package | Installed Version | Purpose |
| :--- | :--- | :--- |
| `axios` | `1.22.0` | HTTP client for REST API requests |
| `react` | `18.3.1` | UI component library (includes Context API) |
| `react-dom` | `18.3.1` | React DOM renderer |
| `react-router-dom` | `6.30.6` | Client-side routing |

### Development Dependencies
| Package | Installed Version | Purpose |
| :--- | :--- | :--- |
| `@testing-library/react` | `16.x` | React component testing helpers for Vitest |
| `@vitejs/plugin-react` | `4.7.0` | Vite React integration |
| `autoprefixer` | `10.7.1` | CSS vendor prefixing |
| `jsdom` | `25.x` | DOM test environment for Vitest (`vite.config.js`) |
| `postcss` | `8.5.35` | CSS processing for Tailwind |
| `tailwindcss` | `3.4.19` | Utility-first CSS framework |
| `vite` | `6.4.6` | Frontend build tool and dev server |
| `vitest` | `2.1.9` | Frontend test runner |

---

## 4. Environment Variables & Configuration Files

### Root Configuration Files
- `.gitignore`: Excludes `node_modules/`, `.env`, `.env.*` (while keeping `!.env.example` and `!**/.env.example`), `dist/`, `build/`, `.vite/`, `coverage/`, `logs/`, `*.log`, IDE/OS files.
- `.editorconfig`: UTF-8 encoding, LF line endings, 2-space indentation, final newline insertion.
- `.gitattributes`: LF normalization for text files, CRLF for `.bat`/`.cmd`, binary handling for media/font assets.
- `package.json`: Root orchestration scripts (`install:client`, `install:server`, `install:all`, `dev:client`, `dev:server`, `build:client`, `test:client`, `test:server`).
- `seed-catalog.ps1` & `server/package.json` (`seed:catalog`): Root PowerShell catalog seeder delegating to `server/scripts/seedCatalog.js` (requires `NODE_ENV=development` and `MONGODB_URI` in `server/.env`; never runs automatically at startup or in tests).
- `LICENSE`: MIT License (Copyright 2026 Akash Das).
- `README.md`: Project overview, roadmap, structure, and setup instructions.

### Frontend Styling & Build Configuration
- `client/tailwind.config.js`: Tailwind CSS v3 configuration scanning `./index.html` and `./src/**/*.{js,jsx,ts,tsx}` with centralized design tokens: warm-neutral `canvas` (`#F6F5F0`), crisp `surface` (`#FFFFFF`), `surfaceMuted` (`#EFECE4`), `ink` (`#1E242B`), muted indigo `brand`, `tealMuted`, `sage` accents, and `shadow-card` / `shadow-card-hover`.
- `client/postcss.config.js`: PostCSS pipeline with `tailwindcss` and `autoprefixer`.
- `client/src/index.css`: Tailwind directives (`@tailwind base/components/utilities`), `bg-canvas text-ink` base styling, focus-visible resets, and `.container-app` / `.card-surface` utility classes.

### Frontend Environment Template (`client/.env.example`)
| Variable | Scope | Description | Default / Example |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Client | Backend API base URL | `http://localhost:5000/api` |

### Backend Environment Configuration (`server/config/env.js` & `server/.env.example`)
- `server/config/env.js` loads `server/.env` explicitly via `dotenv` when `NODE_ENV !== 'test'` (keeping automated tests isolated from local Atlas credentials), validates `NODE_ENV` (`development` | `production` | `test`, default `development`), validates `PORT` (integer `1–65535`, default `5000`), parses comma-separated `CLIENT_URL` origins (default `http://localhost:5173` in development/test; required and non-wildcard in production), validates `RATE_LIMIT_WINDOW_MS` (default `900000`) and `RATE_LIMIT_MAX_REQUESTS` (default `100` in production, `200` in development/test), validates `MONGODB_URI` (required in development/production, optional `null` in test, must use `mongodb://` or `mongodb+srv://`), validates `MONGODB_SERVER_SELECTION_TIMEOUT_MS` (`5000`) and `MONGODB_SOCKET_TIMEOUT_MS` (`45000`), and parses optional `DNS_SERVERS` (comma-separated IPv4/IPv6 addresses validated via `node:net` `isIP()`, empty/disabled by default).
- Local `server/.env` (untracked, ignored by `.gitignore:5:.env`) is configured with `MONGODB_URI` targeting `/online_learning_platform` and `DNS_SERVERS=1.1.1.1,1.0.0.1` for local Windows development; `server/.env.example` remains tracked with safe placeholders (`DNS_SERVERS=` empty/disabled by default). Live Atlas connectivity to `online_learning_platform` has been verified.
- `server/config/env.js` also validates `JWT_SECRET` (required `>= 32` chars in `production`; safe dev/test fallback when unset), `JWT_EXPIRES_IN` (`7d`), `BCRYPT_SALT_ROUNDS` (`10` default, `4` in `test`), `COOKIE_NAME` (`auth_token`), `COOKIE_SECURE` (`true` in prod, `false` in dev/test), `COOKIE_SAME_SITE` (`lax` default; `none` requires `COOKIE_SECURE=true`), and `COOKIE_MAX_AGE_MS` (`604800000`).
- `server/jest.config.js` & `server/tests/setupEnv.js`: Configures Jest for Node ESM tests and sets `NODE_ENV=test` prior to importing `server/app.js`.
- `server/config/cors.js` configures `cors` using `env.clientOrigins` with `credentials: true` to support future HTTP-only cookie auth.

| Variable | Scope | Description | Default / Example |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Server | Runtime environment | `development` |
| `PORT` | Server | HTTP server port | `5000` |
| `MONGODB_URI` | Server | MongoDB Atlas connection string | `mongodb+srv://<username>:<password>@<cluster-address>/online_learning_platform?retryWrites=true&w=majority` |
| `MONGODB_SERVER_SELECTION_TIMEOUT_MS` | Server | Mongoose server selection timeout in ms | `5000` |
| `MONGODB_SOCKET_TIMEOUT_MS` | Server | Mongoose socket timeout in ms | `45000` |
| `DNS_SERVERS` | Server | Optional comma-separated DNS resolver IPs (empty = Node default) | `` (unset/empty) |
| `JWT_SECRET` | Server | Secret key for signing JWTs (`>= 32` chars in prod) | `replace_with_a_strong_random_secret_at_least_32_chars` |
| `JWT_EXPIRES_IN` | Server | JWT expiration duration | `7d` |
| `BCRYPT_SALT_ROUNDS` | Server | bcrypt work factor | `12` (`4` in test) |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Server | Failed-login throttle window in ms | `900000` (15 min) |
| `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` | Server | Max failed logins per IP/account per window | `5` |
| `SESSION_IDLE_TIMEOUT_MS` | Server | Session idle timeout configuration in ms | `1800000` (30 min) |
| `CSRF_COOKIE_NAME` | Server | Double-submit CSRF cookie name | `csrf_token` |
| `TRUST_PROXY` | Server | Express `trust proxy` setting behind reverse proxy | `false` |
| `POLICY_VERSION` | Server | Terms & Privacy consent version identifier | `2026-12-v1` |
| `CLIENT_URL` | Server | Allowed frontend origin for CORS | `http://localhost:5173` |
| `COOKIE_NAME` | Server | Auth cookie name | `auth_token` |
| `COOKIE_SECURE` | Server | HTTPS-only cookie flag | `false` |
| `COOKIE_SAME_SITE` | Server | Cookie SameSite policy | `lax` |
| `COOKIE_MAX_AGE_MS` | Server | Cookie max-age in milliseconds | `604800000` |
| `RATE_LIMIT_WINDOW_MS` | Server | Rate-limit window duration in ms | `900000` |
| `RATE_LIMIT_MAX_REQUESTS` | Server | Max requests per window per IP | `200` (dev/test), `100` (prod) |

---

## 5. GitHub Actions CI Configuration (`.github/workflows/`)
- **Backend CI (`.github/workflows/backend-ci.yml`):** Triggers on `workflow_dispatch`, `push`, and `pull_request` to `main` touching `server/**` or the workflow file; runs `npm ci` and `npm test` inside `server/` on `ubuntu-latest` with Node.js `22` (`server/tests/setupEnv.js` sets `NODE_ENV=test`; no MongoDB Atlas connection or GitHub secrets required). Verified passing on GitHub (`17/17` suites, `152/152` tests, run `50183350161`).
- **Frontend CI (`.github/workflows/frontend-ci.yml`):** Triggers on `workflow_dispatch`, `push`, and `pull_request` to `main` touching `client/**` or the workflow file; runs `npm ci`, `npm test`, and `npm run build` inside `client/` on `ubuntu-latest` with Node.js `22`. Verified passing on GitHub (`15/15` files, `89/89` tests, Vite build `142` modules, run `50183350154`).
- **Security Controls:** Top-level `permissions: {}`, job-level `contents: read`, `persist-credentials: false`, and full-SHA pinned official actions (`actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683`, `actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af`).
