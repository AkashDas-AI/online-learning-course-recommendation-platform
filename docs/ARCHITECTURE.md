# System Architecture

> **Status:** Phase 2 Frontend Foundation Implemented (Backend & Database Pending)  
> **Last Updated:** 2026-12-16

---

## 1. High-Level Architecture
The project follows a decoupled MERN stack architecture where the React + Vite frontend (`client/`) communicates with the Node.js + Express backend (`server/`) exclusively via RESTful HTTP APIs. The frontend never connects directly to MongoDB.

```text
[ React + Vite Client (client/) ]  <-- REST API (Axios) -->  [ Express API Server (server/) ]  <-- Mongoose ODM -->  [ MongoDB Atlas ]
```

---

## 2. Frontend & Backend Connection
- **Transport Protocol:** HTTP / REST (`application/json`)
- **API Base Path:** Configured via `VITE_API_BASE_URL` (defaults to `http://localhost:5000/api`) in `client/src/services/apiClient.js`.
- **Credential Handling:** `withCredentials: true` enabled on the centralized Axios client for future HTTP-only cookie authentication (Phase 5).
- **Error Normalization:** Axios response interceptor normalizes HTTP/network errors into `{ status, message, data }`.
- **Current State:** Backend server is not yet implemented (Phase 3); frontend pages currently render from frontend-only mock data in `client/src/constants/mockData.js`.

---

## 3. Data Flow (Client ↔ Server ↔ Database)
*Step-by-step trace of how requests travel from UI interactions through API routes, middleware, controllers/services, and database queries, and how responses flow back to client state.*

### Standard Request Lifecycle
1. **Client Action:** *TBD*
2. **API Request & Middleware:** *TBD*
3. **Business Logic / Service Layer:** *TBD*
4. **Database Operation:** *TBD*
5. **Response & State Update:** *TBD*

---

## 4. Directory & Layer Structure

```text
ONLINE-LEARNING-COURSE-RECOMMENDATION-PLATFORM/
├── client/                         # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   ├── courses/
│   │   │   └── dashboard/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── tests/
│   │   └── utils/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│   (plus src/main.jsx and src/App.jsx)
├── server/                         # Node.js + Express backend
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│   (plus src/main.jsx and src/App.jsx)
├── docs/                           # Technical documentation (12 .md files)
├── .editorconfig
├── .gitattributes
├── .gitignore
├── LICENSE
├── package.json
└── README.md
```
