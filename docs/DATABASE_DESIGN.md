# Database Design

> **Status:** Phase 11 Verified — All 6 Mongoose Models, Indexes & Atlas Live Connection Verified  
> **Last Updated:** 2026-12-18

---

## 1. Database Engine & ODM
- **Database System:** MongoDB Atlas (target database: `online_learning_platform`, configured via `MONGODB_URI` in untracked `server/.env`)
- **Live Connection Status:** **Verified** — SRV/TXT resolution, Atlas connection (`readyState: 1`), database selection (`online_learning_platform`), read-only `admin().ping()` (`{"ok": 1}`), and clean disconnection (`readyState: 0`) all passed.
- **ODM:** Mongoose (`8.24.15`)
- **Configuration Module:** `server/config/database.js`
- **Connection Strategy:**
  - Uses Mongoose 8 native driver defaults (no deprecated `useNewUrlParser` / `useUnifiedTopology` flags).
  - Applies `dns.setServers(env.dnsServers)` **only** when optional `DNS_SERVERS` is configured; preserves default Node.js DNS behavior when unset/empty.
  - Configures `serverSelectionTimeoutMS` (`5000` ms default) and `socketTimeoutMS` (`45000` ms default).
  - Deduplicates concurrent `connectDatabase()` calls and skips `mongoose.connect()` when `readyState === 1`.
  - Registers lifecycle event listeners once (`connected`, `error`, `disconnected`, `reconnected`) without logging `MONGODB_URI` or credentials.
  - Integrates with `server/server.js`: `connectDatabase()` must succeed before `server.listen()` begins; `disconnectDatabase()` runs safely during `SIGINT`/`SIGTERM` shutdown and is a no-op if already disconnected (`readyState === 0`).

---

## 2. Entity-Relationship Overview

```text
User (1) ──< Course (N)              [instructor]
Category (1) ──< Course (N)          [category]
User (N) >──< Category (M)           [preferredCategories]
User (1) ──< Enrollment (N) >── Course (1)   (unique student + course)
Enrollment (1) ── Progress (1)       [student + course + enrollment]
User (1) ──< Review (N) >── Course (1)       (unique student + course)
```

---

## 3. Schemas / Models (`server/models/`)

All models use `mongoose.models.<Name> || mongoose.model(...)` to prevent model recompilation in tests and hot-reload, and are exported from `server/models/index.js`.

| Model | Collection | Key Fields & Validations | Relationships | Indexes |
| :--- | :--- | :--- | :--- | :--- |
| `User` | `users` | `name` (2–80), `email` (unique, lowercase, regex), `passwordHash` (`select: false`, stripped in `toJSON`/`toObject`), `role` (`student`\|`instructor`\|`admin`), `skillLevel` (`Beginner`\|`Intermediate`\|`Advanced`), `interests` (`[String]`), `isActive` (`Boolean`), `timestamps` | `preferredCategories` → `Category[]` | `email` (unique), `role` |
| `Category` | `categories` | `name` (unique, 2–60), `slug` (unique, lowercase), `description` (max 300), `isActive` (`Boolean`), `timestamps` | Referenced by `Course`, `User` | `name` (unique), `slug` (unique) |
| `Course` | `courses` | `title` (3–150), `slug` (unique, lowercase), `description` (10–2000), `level` (`Beginner`\|`Intermediate`\|`Advanced`), `tags` (`[String]`), `durationHours` (min 0), `lessons` (embedded subdocuments), `totalLessons` (synced via `pre('validate')`), `averageRating` (0–5), `reviewCount`, `isPublished`, `timestamps` | `category` → `Category`, `instructor` → `User` | `slug` (unique), `{ category, level, isPublished }`, `tags`, text `{ title, description, tags }` |
| `Enrollment` | `enrollments` | `status` (`active`\|`completed`\|`dropped`), `progressPercentage` (0–100, auto-sets `completed` + `completedAt` at 100%), `enrolledAt`, `completedAt`, `lastAccessedAt`, `timestamps` | `student` → `User`, `course` → `Course` | `{ student, course }` (unique), `{ student, status }` |
| `Progress` | `progresses` | `completedLessonIds` (`[ObjectId]`, deduplicated in `pre('validate')`), `uniqueCompletedLessons`, `totalLessonsSnapshot`, `progressPercentage` (0–100 capped), `lastCompletedAt`, `timestamps` | `student` → `User`, `course` → `Course`, `enrollment` → `Enrollment` | `{ student, course }` (unique), `enrollment` (unique) |
| `Review` | `reviews` | `rating` (1–5), `comment` (max 1000), `timestamps` | `student` → `User`, `course` → `Course` | `{ student, course }` (unique), `{ course, createdAt: -1 }` |

---

## 4. Indexing & Query Optimization
- Compound unique indexes on `Enrollment` (`{ student: 1, course: 1 }`), `Progress` (`{ student: 1, course: 1 }`, `{ enrollment: 1 }`), and `Review` (`{ student: 1, course: 1 }`) enforce business integrity at the database level.
- In Phase 7 Task 1, `enrollmentService` relies on `Enrollment`'s existing `{ student: 1, course: 1 }` unique index as the concurrency safeguard alongside an application-level pre-check, translating MongoDB `11000` duplicate-key errors into `409 ALREADY_ENROLLED`. No schema changes were made.
- `Course` includes `{ category: 1, level: 1, isPublished: 1 }`, `{ tags: 1 }`, and a text index on `title`, `description`, and `tags` to support Phase 6 catalog filtering/search and Phase 8 recommendation candidate queries.
- `categoryService.listPublicCategoriesService` uses a single correlated `$lookup` aggregation on `Category` (`isActive: true`, sorted by `name: 1`) joined with `Course` (`isPublished: true`) to compute `publishedCourseCount` without N+1 queries.
- `progressService` uses `Progress` unique indexes (`{ student: 1, course: 1 }`, `{ enrollment: 1 }`) with atomic `$addToSet` upserts and `11000` duplicate-key recovery, synchronizing `Enrollment.progressPercentage` and `completed` status without N+1 queries.

---

## 5. Catalog Seed Utility (`seed-catalog.ps1` / `server/scripts/seedCatalog.js`)
- **Command:** `.\seed-catalog.ps1` (root PowerShell wrapper invoking `node ./server/scripts/seedCatalog.js --confirm [--instructor-email=<email>]`; npm script `npm --prefix server run seed:catalog`).
- **Scope:** Upserts 4 `Category` documents (`web-development`, `data-science`, `cloud-devops`, `ui-ux`) using `$setOnInsert` and idempotently inserts 6 published `Course` records (2 Web Development, 2 Data Science and ML, 1 Cloud and DevOps, 1 UI/UX Design) only when their `slug` does not already exist.
- **Safety & Safeguards:** Restricted to `NODE_ENV=development`, requires explicit confirmation, preserves existing courses and unpublished drafts without modification, never alters user roles, and defaults to active instructor `instructor.test@example.com` (stopping with an error if missing or inactive, with no silent fallback) while retaining optional `--instructor-email=<email>` override. In Phase 8, authorized execution seeded the 4 categories and 6 published demonstration courses into `online_learning_platform`.
