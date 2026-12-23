# RepairWise Web &amp; Backend API

> Monorepo for the **RepairWise** React web platform (`apps/web`) and Express + Prisma REST API (`apps/api`).  
> See the [root ecosystem README](../README.md) for the full project architecture, screenshots, and Android companion details.

## Stack

- **Frontend (`apps/web`):** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, React Router, Three.js
- **Backend (`apps/api`):** Node.js 20, Express.js, TypeScript, Zod validation, JWT + `scrypt` RBAC, Helmet, CORS, rate limiting
- **Database:** PostgreSQL + Prisma ORM (`33` models, `10` enums; local PostgreSQL or Supabase)

## Commands

Run from `repairwise-web/`:

```bash
npm install               # Install workspace dependencies
npm run db:generate       # Generate Prisma Client
npm run db:migrate        # Run Prisma migrations (requires DATABASE_URL & DIRECT_URL)
npm run db:seed           # Seed 3,921 models, 44 brands, 16 symptoms, 22 rules, 7 guides, INR benchmarks & OEM parts
npm run dev:api           # Start Express REST API on http://localhost:4000
npm run dev:web           # Start Vite React app on http://localhost:5173
npm run build             # Type-check & build both @repairwise/api and @repairwise/web
npm run test              # Run API, diagnostic engine, pricing/compatibility & live DB e2e tests
```

## Documentation

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — Monorepo boundaries and service architecture
- [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Relational schema overview (`prisma/schema.prisma`)
- [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — `/api/v1/*` endpoint specifications
- [DIAGNOSTIC_ENGINE.md](docs/DIAGNOSTIC_ENGINE.md) — Rule evaluation, safety halts, and grounded AI summaries
- [ANDROID_INTEGRATION.md](docs/ANDROID_INTEGRATION.md) — Native companion app sync contract
- [DATA_SOURCES.md](docs/DATA_SOURCES.md) — Verified data sources, INR pricing attribution, and integrity policy
- [SECURITY.md](docs/SECURITY.md) — Authentication, role boundaries, and rate limits
- [DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel + Render + Supabase setup
- [PROGRESS.md](docs/PROGRESS.md) — Development phase history
