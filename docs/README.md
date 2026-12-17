# Technical Documentation Index

Public technical documentation for the **Online Learning & Course Recommendation Platform** (MERN Stack) by **Akash Das**.

## Public Technical Documents (`docs/`)

| Document | Description |
| :--- | :--- |
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Project summary, documentation index, and 12-phase development tracker |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Decoupled MERN system architecture, client-server connectivity, and request/data flow |
| [MODULES_AND_WORKFLOWS.md](./MODULES_AND_WORKFLOWS.md) | Backend and frontend module breakdown, pages, components, and services |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | MongoDB Atlas configuration, 6 Mongoose schemas, ER relationships, indexes, and catalog seeder |
| [API_REFERENCE.md](./API_REFERENCE.md) | REST API endpoints, request/response envelopes, validation rules, and error codes |
| [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md) | JWT `HS256` `HttpOnly` cookies, `tokenVersion` revocation, CSRF double-submit, RBAC, and dev promotion scripts |
| [RECOMMENDATION_ALGORITHM.md](./RECOMMENDATION_ALGORITHM.md) | Deterministic weighted scoring (`R = 0.40I + 0.25S + 0.20C + 0.15T`), cold-start handling, explainability, and data sources |
| [ENROLLMENT_AND_PROGRESS.md](./ENROLLMENT_AND_PROGRESS.md) | Student enrollment lifecycle, atomic lesson completion, progress calculation, and state transitions |
| [DEPENDENCIES_AND_CONFIGURATION.md](./DEPENDENCIES_AND_CONFIGURATION.md) | Runtime tooling, client/server dependencies, and `.env` configuration reference |
| [TESTING_REPORTS.md](./TESTING_REPORTS.md) | Automated Jest/Vitest execution history (`17/17` backend suites, `15/15` frontend files), Vite build, and manual checks |
| [DEBUGGING_AND_KNOWN_ISSUES.md](./DEBUGGING_AND_KNOWN_ISSUES.md) | Active constraints (`ISSUE-001`, `LIMIT-001`–`LIMIT-010`) and resolved debugging notes |
| [EXECUTION_LOG.md](./EXECUTION_LOG.md) | Chronological development, testing, and closure log |

> **Note:** Personal study and interview-preparation guides are stored separately under `docs/interview-preparation/` and excluded from Git tracking via `.gitignore`.
