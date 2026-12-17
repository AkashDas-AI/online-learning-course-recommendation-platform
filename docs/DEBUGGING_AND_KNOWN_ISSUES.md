# Debugging and Known Issues

> **Status:** Active  
> **Last Updated:** 2026-12-16

---

## 1. Active Known Issues
*No known issues recorded yet.*

| ISSUE-001 | Windows Shell / Workspace Path | Workspace folder name contains `&` (`Online Learning & Course Recommendation Platform`), causing `cmd.exe /d /s /c` and `node_modules/.bin/*.cmd` shims (`npx`, `npm rebuild`, default `.bin` scripts) to split the path at `&`. | Low (Mitigated) | Package scripts in `client/package.json` and `server/package.json` now invoke `node ./node_modules/...` directly; for ad-hoc CLI tools, invoke `node` directly from PowerShell rather than `.cmd` shims. |
| LIMIT-001 | Phase 2 Frontend Placeholders | All course catalog, enrollment, recommendation, and progress views use static frontend mock data (`client/src/constants/mockData.js`); `ProtectedRoutePlaceholder`, `LoginPage`, and `RegisterPage` do not enforce real auth. | Expected (Phase 2 Scope) | Will be replaced by live Express/MongoDB APIs across Phases 3–9. |
| LIMIT-002 | Phase 3/4 Backend Scope | `GET /api/health` confirms Express API process availability only; MongoDB Atlas live connection is currently blocked by (1) Node.js `v22.23.2` `dns.getServers()` defaulting to `127.0.0.1` (`querySrv ECONNREFUSED`) and (2) Atlas rejecting the TLS handshake with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` (`SSL alert number 80`), indicating current public IP is not in Atlas IP Access List. | Active (Environment / Atlas) | Update Atlas IP Access List with current public IP (or `0.0.0.0/0` for dev) and resolve Node DNS (`dns.setServers` or Windows DNS/Node config pending Architect approval). |

---

## 2. Resolved Issues & Debugging Log

### [2026-12-17] — Live MongoDB Atlas Connection Diagnostics
- **Symptom:** `npm run dev:server` failed with `querySrv ECONNREFUSED _mongodb._tcp.jobtrackercluster.uccwkny.mongodb.net`.
- **Stage 1 Finding (DNS SRV):** Windows WiFi IPv4 DNS is `{1.1.1.1, 1.0.0.1}`, but Node.js `v22.23.2` `dns.getServers()` reported `['127.0.0.1']` (no local DNS daemon on port 53). In an isolated diagnostic process with `dns.setServers(['1.1.1.1', '1.0.0.1'])`, `resolveSrv` returned all 3 Atlas shard hosts and `resolveTxt` returned `authSource=admin&replicaSet=atlas-5bv2iy-shard-0`.
- **Stage 2 Finding (TLS / Atlas IP Access List):** With SRV resolution working, both `connectDatabase()` and raw `node:tls` handshake to `ac-r7nu9yw-shard-00-00.uccwkny.mongodb.net:27017` (and `family: 4` IPv4) failed with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` (`SSL alert number 80`) / `MongooseServerSelectionError`. This indicates the current public IP address (dynamic ISP IPv4/IPv6) is not whitelisted in MongoDB Atlas Network Access (or the cluster is paused).
- **Status:** No global DNS override was added to `server/config/database.js` (awaiting Architect approval). Live Atlas connection & ping remain pending Atlas IP Access List update and DNS resolution decision.

### [2026-12-16] — npm 12 Blocked Install Scripts for `esbuild` and `bcrypt`
- **Symptom:** Initial `npm install` completed with warnings that install scripts for `esbuild@0.25.12`, `esbuild@0.21.5`, and `bcrypt@5.1.1` were blocked by npm 12 `allowScripts` policy; importing `bcrypt` failed with `Cannot find module .../bcrypt_lib.node`.
- **Root Cause:** npm 12 blocks lifecycle install scripts unless explicitly approved in `package.json` (`allowScripts`), and `npm --prefix server rebuild bcrypt` failed under `cmd.exe` because `&` in the workspace folder path split the command string.
- **Resolution:** Approved `esbuild` in `client/package.json` and `bcrypt` in `server/package.json` via `npm install-scripts approve`, rebuilt `esbuild` in `client/`, and executed `node-pre-gyp install --fallback-to-build` directly via Node inside `server/node_modules/bcrypt`. Verified both `vite/6.4.6` and `bcrypt` load cleanly.
