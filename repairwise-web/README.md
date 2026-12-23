# RepairWise Web

**Know What's Wrong. Before You Pay for Repairs.**

RepairWise is an AI-assisted smartphone diagnostics, repair intelligence, and spare parts discovery platform built to help consumers investigate smartphone issues before spending money on repairs.

## Repositories
- `repairwise-web/` — Monorepo containing the React + Vite frontend (`apps/web`), Node.js + Express + Prisma backend (`apps/api`), and architecture documentation (`docs/`).
- `repairwise-android/` — Native Android diagnostic app based on [abCheck](https://github.com/abanana84/abCheck) (Apache 2.0).

## Quick Start
1. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `JWT_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client:
   ```bash
   npm run db:generate
   ```
4. Run database migrations and seed (requires PostgreSQL):
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
5. Start backend API (`http://localhost:4000`) and frontend (`http://localhost:5173`):
   ```bash
   npm run dev:api
   npm run dev:web
   ```

## Documentation
- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- [DIAGNOSTIC_ENGINE.md](docs/DIAGNOSTIC_ENGINE.md)
- [ANDROID_INTEGRATION.md](docs/ANDROID_INTEGRATION.md)
- [DATA_SOURCES.md](docs/DATA_SOURCES.md)
- [SECURITY.md](docs/SECURITY.md)
- [DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [PROGRESS.md](docs/PROGRESS.md)
