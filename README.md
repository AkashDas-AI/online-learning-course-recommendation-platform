# Online Learning & Course Recommendation Platform

**Author:** Akash Das  
**Stack:** MERN (MongoDB, Express.js, React, Node.js)  
**Current Status:** Phase 1 — Setup Environment (Folder structure, dependency manifests, and environment templates)

---

## Overview

A full-stack web application for online learning, course browsing, enrollment management, lesson progress tracking, and personalized content-based course recommendations.

---

## Technology Stack

- **Frontend:** React.js, Vite, Tailwind CSS, React Router DOM, Axios, Context API
- **Backend:** Node.js, Express.js, Mongoose ODM, JWT, bcrypt, Express Validator, Helmet, CORS, Express Rate Limit, cookie-parser
- **Database:** MongoDB Atlas
- **Testing:** Vitest (frontend), Jest & Supertest (backend)

---

## Twelve-Phase Development Roadmap

1. **Phase 1 — Setup Environment:** Project folders, environment configuration, and dependencies *(In Progress)*
2. **Phase 2 — Frontend Creation:** React pages, components, styling, and navigation
3. **Phase 3 — Backend Setup:** Express server, routes, controllers, and middleware
4. **Phase 4 — MongoDB Connection:** Database configuration and Mongoose models
5. **Phase 5 — Authentication:** Registration, login, JWT, and authorization
6. **Phase 6 — Course Module:** Course CRUD, browsing, and searching
7. **Phase 7 — Enrollment Module:** Student enrollment and course management
8. **Phase 8 — Recommendation Logic:** Personalized weighted course scoring
9. **Phase 9 — Progress Tracking:** Lesson completion and progress calculation
10. **Phase 10 — Dashboard and UI Polish:** Student dashboard and responsive interface
11. **Phase 11 — Testing:** API, frontend, and integration testing
12. **Phase 12 — GitHub Upload:** Documentation, repository, and final presentation

---

## Initial Project Structure

```text
ONLINE-LEARNING-COURSE-RECOMMENDATION-PLATFORM/
├── client/                 # React + Vite frontend
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       │   ├── common/
│       │   ├── layout/
│       │   ├── courses/
│       │   └── dashboard/
│       ├── constants/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── routes/
│       ├── services/
│       ├── tests/
│       └── utils/
├── server/                 # Node.js + Express backend
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   └── validators/
└── docs/                   # Technical documentation
```

---

## Environment Setup Notes

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Copy environment templates to local `.env` files (never commit `.env`):
   - `client/.env.example` -> `client/.env`
   - `server/.env.example` -> `server/.env`
3. Refer to `docs/DEPENDENCIES_AND_CONFIGURATION.md` for full dependency and environment details.
