# RepairWise — Security Architecture

## Controls Implemented (Phase 1)
- **Password Hashing**: Node.js `crypto.scrypt` with random 16-byte salt and `timingSafeEqual` verification.
- **Authentication**: Signed JWTs (`HS256`) using `JWT_SECRET` from environment variables.
- **Authorization**: Role-based middleware (`requireAuth`, `requireRole`) protecting user and admin endpoints.
- **Input Validation**: Zod schemas on all request bodies, query parameters, and environment variables.
- **HTTP Hardening**: `helmet` headers, strict CORS origin allowlist, JSON body size limits (`1mb`).
- **Rate Limiting**: `express-rate-limit` on global API routes and stricter limiter on `/auth/*`.
- **SQL Injection & XSS**: Parameterized Prisma queries only; no raw SQL concatenation; React escapes output by default.
- **Secrets Management**: Zero secrets committed; `.env.example` provided. Frontend only receives public `VITE_API_URL`.
- **Audit Logging**: `AuditLog` table schema ready for administrative and sensitive mutations.
