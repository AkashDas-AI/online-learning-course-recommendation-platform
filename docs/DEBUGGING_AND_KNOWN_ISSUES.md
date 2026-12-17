# Debugging and Known Issues

> **Status:** Active  
> **Last Updated:** 2026-12-16

---

## 1. Active Known Issues
*No known issues recorded yet.*

| ISSUE-001 | Windows Shell / Workspace Path | Workspace folder name contains `&` (`Online Learning & Course Recommendation Platform`), causing `cmd.exe /d /s /c` and `node_modules/.bin/*.cmd` shims (`npx`, `npm rebuild`, default `.bin` scripts) to split the path at `&`. | Low (Mitigated) | Package scripts in `client/package.json` and `server/package.json` now invoke `node ./node_modules/...` directly; for ad-hoc CLI tools, invoke `node` directly from PowerShell rather than `.cmd` shims. |
| LIMIT-001 | Phase 2 Frontend Placeholders | All course catalog, enrollment, recommendation, and progress views use static frontend mock data (`client/src/constants/mockData.js`); `ProtectedRoutePlaceholder`, `LoginPage`, and `RegisterPage` do not enforce real auth. | Expected (Phase 2 Scope) | Will be replaced by live Express/MongoDB APIs across Phases 3–9. |
| LIMIT-002 | Phase 4 Database Scope | Atlas connection & `ping` (`{"ok": 1}`) succeeded when using `DNS_SERVERS=1.1.1.1,1.0.0.1`, but `mongoose.connection.name` is currently `test` because local `server/.env` `MONGODB_URI` pathname is `/`. Mongoose models remain deferred to Phase 4 Task 2. | Active (Local `.env`) | User needs to update local `server/.env` `MONGODB_URI` pathname to `/online_learning_platform` (and set `DNS_SERVERS=1.1.1.1,1.0.0.1` locally on Windows if Node `c-ares` defaults to `127.0.0.1`). |

---

## 2. Resolved Issues & Debugging Log

### [2026-12-17] — Live MongoDB Atlas Connection Diagnostics
- **Symptom:** `npm run dev:server` failed with `querySrv ECONNREFUSED _mongodb._tcp.jobtrackercluster.uccwkny.mongodb.net`.
- **Stage 1 Finding (DNS SRV):** Windows WiFi IPv4 DNS is `{1.1.1.1, 1.0.0.1}`, but Node.js `v22.23.2` `dns.getServers()` reported `['127.0.0.1']` (no local DNS daemon on port 53). In an isolated diagnostic process with `dns.setServers(['1.1.1.1', '1.0.0.1'])`, `resolveSrv` returned all 3 Atlas shard hosts and `resolveTxt` returned `authSource=admin&replicaSet=atlas-5bv2iy-shard-0`.
- **Stage 2 Finding (TLS / Atlas IP Access List):** With SRV resolution working, both `connectDatabase()` and raw `node:tls` handshake to `ac-r7nu9yw-shard-00-00.uccwkny.mongodb.net:27017` (and `family: 4` IPv4) failed with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` (`SSL alert number 80`) / `MongooseServerSelectionError`. This indicates the current public IP address (dynamic ISP IPv4/IPv6) is not whitelisted in MongoDB Atlas Network Access (or the cluster is paused).
- **Update (After Architect Approval):** Implemented optional `DNS_SERVERS` setting in `server/config/env.js` (validated via `node:net` `isIP()`) and `server/config/database.js` (applied only when non-empty). With Atlas IP updated and `DNS_SERVERS=1.1.1.1,1.0.0.1`, live Atlas connection (`readyState: 1`), `ping` (`{"ok": 1}`), and clean disconnection (`readyState: 0`) succeeded; `mongoose.connection.name` reported `test` because `server/.env` `MONGODB_URI` pathname is still `/`.

### [2026-12-16] — npm 12 Blocked Install Scripts for `esbuild` and `bcrypt`
- **Symptom:** Initial `npm install` completed with warnings that install scripts for `esbuild@0.25.12`, `esbuild@0.21.5`, and `bcrypt@5.1.1` were blocked by npm 12 `allowScripts` policy; importing `bcrypt` failed with `Cannot find module .../bcrypt_lib.node`.
- **Root Cause:** npm 12 blocks lifecycle install scripts unless explicitly approved in `package.json` (`allowScripts`), and `npm --prefix server rebuild bcrypt` failed under `cmd.exe` because `&` in the workspace folder path split the command string.
- **Resolution:** Approved `esbuild` in `client/package.json` and `bcrypt` in `server/package.json` via `npm install-scripts approve`, rebuilt `esbuild` in `client/`, and executed `node-pre-gyp install --fallback-to-build` directly via Node inside `server/node_modules/bcrypt`. Verified both `vite/6.4.6` and `bcrypt` load cleanly.
