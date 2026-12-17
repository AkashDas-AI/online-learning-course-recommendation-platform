# Database Design

> **Status:** Phase 4 Task 1 Connection Foundation Implemented (Schemas & Models Pending Task 2)  
> **Last Updated:** 2026-12-16

---

## 1. Database Engine & ODM
- **Database System:** MongoDB Atlas (intended database: `online_learning_platform`, configured via `MONGODB_URI` in untracked `server/.env`)
- **Live Connection Status:** Atlas SRV resolution, connection (`readyState: 1`), `admin().ping()` (`{"ok": 1}`), and clean disconnection (`readyState: 0`) succeeded with `DNS_SERVERS=1.1.1.1,1.0.0.1`; however, `mongoose.connection.name` reported `test` because local `server/.env` `MONGODB_URI` pathname is currently `/` (awaiting user adding `/online_learning_platform`).
- **ODM:** Mongoose (`8.24.15`)
- **Configuration Module:** `server/config/database.js`
- **Connection Strategy:**
  - Uses Mongoose 8 native driver defaults (no deprecated `useNewUrlParser` / `useUnifiedTopology` flags).
  - Applies `dns.setServers(env.dnsServers)` **only** when optional `DNS_SERVERS` is configured; preserves default Node.js DNS behavior when unset/empty.
  - Configures `serverSelectionTimeoutMS` (`5000` ms default via `MONGODB_SERVER_SELECTION_TIMEOUT_MS`) and `socketTimeoutMS` (`45000` ms default via `MONGODB_SOCKET_TIMEOUT_MS`).
  - Deduplicates concurrent `connectDatabase()` calls and skips `mongoose.connect()` when `readyState === 1`.
  - Registers lifecycle event listeners once (`connected`, `error`, `disconnected`, `reconnected`) without logging `MONGODB_URI` or credentials.
  - Integrates with `server/server.js`: `connectDatabase()` must succeed before `server.listen()` begins; `disconnectDatabase()` runs safely during `SIGINT`/`SIGTERM` shutdown and is a no-op if already disconnected (`readyState === 0`).

---

## 2. Entity-Relationship Overview
*ER diagram and relationship summary for `Users`, `Courses`, `Enrollments`, `Progress`, `Reviews`, and `Categories` will be documented in Phase 4 Task 2 when Mongoose models are implemented.*

---

## 3. Schemas / Models
*No Mongoose application models have been created yet (scheduled for Phase 4 Task 2).*

| Model / Collection | Purpose | Status |
| :--- | :--- | :--- |
| `Users` | Learner/instructor/admin accounts & preferences | Pending Phase 4 Task 2 |
| `Courses` | Course catalog, syllabus, tags, level | Pending Phase 4 Task 2 |
| `Enrollments` | Student course enrollments & status | Pending Phase 4 Task 2 |
| `Progress` | Unique lesson completion records | Pending Phase 4 Task 2 |
| `Reviews` | Course ratings & learner feedback | Pending Phase 4 Task 2 |
| `Categories` | Course category taxonomy | Pending Phase 4 Task 2 |

---

## 4. Indexing & Query Optimization
*Indexes and unique constraints will be documented alongside the Mongoose schemas in Phase 4 Task 2.*
