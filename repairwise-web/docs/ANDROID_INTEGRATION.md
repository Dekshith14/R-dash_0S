# RepairWise — Android Integration Specification

## Foundation
- Base repository: `repairwise-android/` cloned from `https://github.com/abanana84/abCheck` (Apache 2.0).
- Package retention: `com.abanana.abattery` (preserving existing diagnostic logic and unit tests during transition).
- Planned rebrand: **RepairWise Diagnostics** (user-facing strings, theme tokens, report headers).

## Integration Architecture
- Android **never** connects directly to PostgreSQL.
- All communication uses authenticated HTTPS REST calls to `repairwise-web` backend (`/api/v1`).
- Offline-first local report export (Text/JSON/HTML/PDF/PNG via `ReportExporter.kt`) remains available without an account.

## Planned Consent-Driven Sync Flow (Phase 4)
1. User signs in via RepairWise Web and starts a `DiagnosticSession`.
2. User signs in to RepairWise Android or pairs via short-lived session token.
3. User runs supported hardware tests (battery, CPU/RAM, display, touch, audio, mic, camera, sensors, connectivity).
4. Android packages `DeviceSnapshot` + `DiagnosticResults` into JSON with explicit `measured` vs `unavailable` flags.
5. User reviews the exact payload and explicitly confirms upload (`consentGranted: true`).
6. Android POSTs to `/api/v1/diagnostics/sessions/:id/measurements`.
7. Backend stores normalized `DiagnosticMeasurement` rows and triggers rule-based evaluation.

## Measurement Honesty Rules
- Unavailable readings stay `null` / `N/A`; never fabricate battery health, cycle counts, or thermal values.
- Software telemetry never claims a confirmed motherboard or charging IC fault.
