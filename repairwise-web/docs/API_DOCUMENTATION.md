# RepairWise — REST API Documentation (v1)

Base URL (development): `http://localhost:4000/api/v1`

## Health
- `GET /health` — API health, version, and database connectivity status.

## Authentication
- `POST /auth/register` — Create a `USER` account (scrypt-hashed password, Zod validated).
- `POST /auth/login` — Authenticate and receive signed JWT.
- `GET /auth/me` — Retrieve authenticated user profile (requires `Authorization: Bearer <token>`).
- `POST /auth/logout` — Stateless logout acknowledgment.

## Device Intelligence
- `GET /devices/brands` — List manufacturers (`Samsung`, `OnePlus`, `Xiaomi`, `Redmi`, `Realme`, `Vivo`, `Oppo`, `Apple`, `Motorola`, `Nothing`, etc.).
- `GET /devices` — Search/filter devices by `brand`, `q`, `year`, pagination (`page`, `limit`).
- `GET /devices/:slug` — Detailed device record with variants, specifications, components, and images.

## Diagnostics
- `GET /diagnostics/categories` — List diagnostic categories and symptoms.
- `GET /diagnostics/symptoms` — List supported symptoms (optional `category` filter).
- `GET /diagnostics/symptoms/:slug/questions` — Get contextual diagnostic questions for a symptom.
- `POST /diagnostics/sessions` — Create a new diagnostic session (requires auth).
- `GET /diagnostics/sessions` — List current user's diagnostic sessions (requires auth).
- `POST /diagnostics/sessions/:id/measurements` — Upload Android diagnostic measurements with explicit consent flag (requires auth).

## Repair Guides
- `GET /repairs/guides` — List published repair guides (filter by `deviceSlug`, `difficulty`).
- `GET /repairs/guides/:slug` — Full repair guide with steps, tools, precautions, and media.

## Repair Pricing & Quote Checker
- `GET /pricing/repairs` — Search INR repair price records.
- `POST /pricing/quote-check` — Compare a user-supplied repair quote against available database price records. Returns `status: "INSUFFICIENT_DATA"` when no verified records exist rather than inventing prices.

## Spare Parts
- `GET /parts` — Search spare parts by `category`, `deviceSlug`, `modelNumber`, `condition`.
- `GET /parts/:id` — Spare part details with compatibility and supplier price records.

## Admin (`ROLE = ADMIN`)
- `GET /admin/overview` — Entity counts and pending verification summary.
- `POST /admin/brands` — Create a new manufacturer brand.
