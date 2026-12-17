# Recommendation Algorithm

> **Status:** Phase 11 Verified — Engine, `GET /api/recommendations`, Frontend Recommendations & Live Dashboard Verified  
> **Last Updated:** 2026-12-18

---

## 1. Overview
`server/services/recommendationService.js` computes personalized, deterministic, explainable course recommendations for an authenticated student without external AI APIs.

---

## 2. Input Signals & Features
- **User (`User.js`):** `skillLevel` (`Beginner` | `Intermediate` | `Advanced`), `interests` (`[String]`), `preferredCategories` (`[ObjectId]` referencing `Category`). (`learningGoals` is supported optionally in-memory if supplied, though not persisted in `User.js`.)
- **Course (`Course.js`):** `isPublished`, `title`, `description`, `category` (`_id`, `name`, `slug`), `instructor` (`_id`, `name`), `level`, `tags`, `averageRating`, `reviewCount`, `durationHours`, `totalLessons`. (`lessons` is excluded from recommendation queries.)
- **Enrollment (`Enrollment.js`):** Existing student enrollments (`active`, `completed`, `dropped`) used solely to exclude already-enrolled courses.

---

## 3. Scoring Formula & Weights
Each component is normalized to `[0, 100]` and combined via:

```text
R = 0.40 * I + 0.25 * S + 0.20 * C + 0.15 * T
```

- **Interest Match (`I`, 40%):** Normalizes and deduplicates `user.interests`, tokenizes course `title`, `description`, `category.name`, and `tags` at word boundaries (preventing partial-word false positives such as `"java"` matching `"javascript"` or `"ai"` matching `"detail"`). Single-word interests require exact token match (`1.0`); multi-word phrases score `1.0` for exact phrase match or `0.5` when all constituent tokens appear.
- **Skill-Level Suitability (`S`, 25%):** Deterministic matrix:
  - `Beginner` student: `Beginner` = `100`, `Intermediate` = `65`, `Advanced` = `25`
  - `Intermediate` student: `Intermediate` = `100`, `Advanced` = `75`, `Beginner` = `60`
  - `Advanced` student: `Advanced` = `100`, `Intermediate` = `70`, `Beginner` = `35`
  - Missing or invalid `skillLevel`/`level` returns `0`.
- **Category Match (`C`, 20%):** Compares `course.category._id` against `user.preferredCategories` (`ObjectId` string comparison): `100` on exact match, `0` otherwise.
- **Tag Match (`T`, 15%):** Deduplicates both `user.interests` and `course.tags` (preventing duplicate tag inflation). Exact normalized tag match = `1.0`; token overlap = `0.5`; normalized by `min(uniqueInterests.length, uniqueTags.length)` and clamped to `[0, 100]`.

---

## 4. Eligibility, Cold-Start, Ranking & Explainability
1. **Eligibility & Exclusion Policy:** Only `isPublished: true` courses are queried. All courses with any `Enrollment` record for the student (`active`, `completed`, `dropped`) are excluded via `{ _id: { $nin: excludedIds } }` and deduplicated in memory because `Enrollment` enforces a unique `{ student, course }` constraint.
2. **Cold-Start Handling:** When all preference inputs (`interests`, `preferredCategories`, and valid `skillLevel`) are absent, `isColdStart: true`, `score: 0`, and courses rank deterministically by catalog quality (`averageRating` desc, `reviewCount` desc, `_id` asc) with an explicit cold-start notice.
3. **Deterministic Ranking:** Sorts by `score` desc → `averageRating` desc → `reviewCount` desc → `course._id` asc.
4. **Explainability:** Each result returns `{ course, score, breakdown: { interestScore, skillScore, categoryScore, tagScore }, reasons, isColdStart }`. Reasons are generated strictly from non-zero component scores (`skillScore >= 70` for skill suitability).
5. **Query & Performance Notes:** Uses 3 targeted queries (`User.findById`, `Enrollment.find`, `Course.find` with `.select(...)` excluding `lessons`) with zero N+1 loops. For very large catalogs in future scale, pre-filtering or caching can be layered without changing the scoring contract.
6. **Frontend Integration (Task 3):** `client/src/services/recommendationService.js` fetches `GET /api/recommendations` with `AbortController` support, preserving backend ranking order verbatim. `client/src/components/courses/RecommendationCard.jsx` renders `<score>/100 Match` (or `Catalog Pick` on cold-start), an accessible expandable `"Why this course is recommended"` panel (reasons + 0–100 progress bars), and `/courses/:id` navigation.

---

## 5. Dataset, Data Sources & Algorithm vs. ML Distinction
- **Data Sources:** The catalog uses manually authored demonstration records idempotently seeded into MongoDB Atlas via `.\seed-catalog.ps1` (`server/scripts/seedCatalog.js`: `4` categories and `6` published courses), alongside user-entered profile preferences (`skillLevel`, `interests`, `preferredCategories`) and course records created by instructors. It does **not** use an external real-world dataset.
- **Deterministic Algorithm (Not Trained ML):** `recommendationService.js` implements a deterministic, rule-based, weighted multi-factor scoring algorithm (`R = 0.40I + 0.25S + 0.20C + 0.15T`), **not** a trained machine-learning or deep-learning model. Accordingly, no ML training dataset, precision/recall/F1 metrics, or offline benchmark scores are claimed.
- **Current Limitations:** `User.js` persists `skillLevel`, `interests`, and `preferredCategories`, and no frontend profile-editing UI exists yet to modify preferences post-registration (`LIMIT-009`).
