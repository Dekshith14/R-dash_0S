# RepairWise — Deployment Guide

## Target Free-Tier Architecture
- **Web Frontend (`apps/web`)**: Vercel (`npm run build -w apps/web`, output `apps/web/dist`).
- **Backend API (`apps/api`)**: Render Web Service (`npm run build -w apps/api`, start `npm run start -w apps/api`).
- **Database**: Supabase PostgreSQL (`DATABASE_URL` pooled, `DIRECT_URL` for Prisma migrations).
- **Storage**: Supabase Storage (for device images, repair media, and uploaded diagnostic photos).
- **Android**: Release APK / Android App Bundle (`.aab`) built via Gradle in `repairwise-android`.

## Local Development Setup
```bash
cd repairwise-web
cp .env.example .env
npm install
npm run db:generate -w apps/api
# Configure DATABASE_URL in .env, then run:
npm run db:migrate -w apps/api
npm run db:seed -w apps/api
npm run dev
```

## Testing Commands
```bash
npm run test -w apps/api
npm run build
```
