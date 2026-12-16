# Debugging and Known Issues

> **Status:** Active  
> **Last Updated:** 2026-12-16

---

## 1. Active Known Issues
*No known issues recorded yet.*

| ISSUE-001 | Windows Shell / Workspace Path | Workspace folder name contains `&` (`Online Learning & Course Recommendation Platform`), causing `cmd.exe /d /s /c` and `node_modules/.bin/*.cmd` shims (`npx`, `npm rebuild`, default `.bin` scripts) to split the path at `&`. | Low (Mitigated) | Package scripts in `client/package.json` and `server/package.json` now invoke `node ./node_modules/...` directly; for ad-hoc CLI tools, invoke `node` directly from PowerShell rather than `.cmd` shims. |
| LIMIT-001 | Phase 2 Frontend Placeholders | All course catalog, enrollment, recommendation, and progress views use static frontend mock data (`client/src/constants/mockData.js`); `ProtectedRoutePlaceholder`, `LoginPage`, and `RegisterPage` do not enforce real auth. | Expected (Phase 2 Scope) | Will be replaced by live Express/MongoDB APIs across Phases 3–9. |
| LIMIT-002 | Phase 3/4 Backend Scope | `GET /api/health` confirms Express API process availability only; MongoDB Atlas live connection requires a local `.env` with `MONGODB_URI` (tested via mocked Mongoose in Jest; Mongoose models pending Phase 4 Task 2; auth/domain routes pending Phases 5–9). | Expected (Phase 4 Task 1 Scope) | Models will be added in Phase 4 Task 2; live Atlas verification is performed by the project owner. |

---

## 2. Resolved Issues & Debugging Log

### [2026-12-16] — npm 12 Blocked Install Scripts for `esbuild` and `bcrypt`
- **Symptom:** Initial `npm install` completed with warnings that install scripts for `esbuild@0.25.12`, `esbuild@0.21.5`, and `bcrypt@5.1.1` were blocked by npm 12 `allowScripts` policy; importing `bcrypt` failed with `Cannot find module .../bcrypt_lib.node`.
- **Root Cause:** npm 12 blocks lifecycle install scripts unless explicitly approved in `package.json` (`allowScripts`), and `npm --prefix server rebuild bcrypt` failed under `cmd.exe` because `&` in the workspace folder path split the command string.
- **Resolution:** Approved `esbuild` in `client/package.json` and `bcrypt` in `server/package.json` via `npm install-scripts approve`, rebuilt `esbuild` in `client/`, and executed `node-pre-gyp install --fallback-to-build` directly via Node inside `server/node_modules/bcrypt`. Verified both `vite/6.4.6` and `bcrypt` load cleanly.
