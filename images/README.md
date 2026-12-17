# Application & System Evidence Screenshots

This folder stores genuine screenshots of the **Online Learning & Course Recommendation Platform** captured on **2026-12-18** from the live running application (`http://localhost:5173` + `http://localhost:5000`).

## Captured Screenshots

| Filename | Represents | Page / Tool Captured | Date | Resolution & Format | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `01-register-page.png` | Registration form, skill-level & consent fields, password controls | `/register` (Chrome DevTools `1920×1080`, unauthenticated context) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `02-login-page.png` | Login interface, email/password inputs, Show/Hide toggle | `/login` (Chrome DevTools `1920×1080`, unauthenticated context) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `03-learner-dashboard.png` | Authenticated student dashboard, KPIs, enrolled courses, recommendations, recent activity | `/dashboard` (Chrome DevTools `1920×1080`, demo student `akash@example.com`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `04-course-listing.png` | Public course catalog, search bar, category tabs with counts, level/sort filters, course cards | `/courses` (Chrome DevTools `1920×1080`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `05-course-details.png` | Course header, instructor, description, syllabus with lesson completion state & progress bar | `/courses/6b242732ba12af2ef1704e04` (Chrome DevTools `1920×1080`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `06-recommended-courses.png` | Student recommendations ranked with match scores and explanation toggles | `/recommendations` (Chrome DevTools `1920×1080`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `07-enrolled-courses.png` | Student enrolled courses (`All`/`Active`/`Completed`/`Dropped` filters) and progress bars | `/my-courses` (Chrome DevTools `1920×1080`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `08-progress-tracking.png` | Student learning progress summary, completion percentages, completed lesson counts | `/progress` (Chrome DevTools `1920×1080`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `09-mongodb-course-data.png` | MongoDB Atlas Data Explorer `online_learning_platform.courses` collection and representative course documents | MongoDB Atlas Data Explorer (user-captured) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |
| `10-api-testing.png` | Postman `GET http://localhost:5000/api/courses` request, `200 OK` status, and JSON response | Postman (user-captured, resized to `1920×1080`) | 2026-12-18 | `1920 × 1080` (16:9) PNG | Captured |

## Notes
- All 8 application UI screenshots (`01`–`08`) were captured using Chrome DevTools viewport emulation at `1920 × 1080` (`16:9` aspect ratio) without stretching or distorting any image.
- All captured screenshots were inspected for privacy: no real passwords, JWTs, cookies, CSRF tokens, or database connection strings appear; only the demo `@example.com` student account is shown.
