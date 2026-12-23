# RepairWise — Implementation & Audit Plan

## Phase 0 Audit Summary

### Workspace
- Root: `c:\Users\deksh\Downloads\Repairwise`
- Runtime: Node.js `v20.20.2`, npm `10.8.2`, Git `2.46.0`, Java `21.0.10`.
- Local PostgreSQL (`psql`) is not currently installed in PATH. Development supports local PostgreSQL or hosted Supabase PostgreSQL via `DATABASE_URL` in `.env`.

### Android Repository Audit (`repairwise-android`, cloned from `https://github.com/abanana84/abCheck`)
- **License**: Apache License 2.0 (`Copyright 2026 ABattery contributors`). All license, copyright, and attribution notices must be retained.
- **Package / Namespace**: `com.abanana.abattery` (`versionCode = 10`, `versionName = 1.3.0`).
- **Build System**: AGP `8.13.2`, Kotlin `2.0.0`, Compose BOM `2024.06.00`, `minSdk = 26` (Android 8.0+), `compileSdk/targetSdk = 36`.
- **Architecture**: MVVM + Hilt DI + Jetpack Compose + Material 3 + Coroutines + StateFlow.
- **Reusable Diagnostic Modules**:
  - `data/battery/BatteryDataSource.kt`: Battery level, temp, voltage, current, power, available capacity/cycle signals.
  - `data/device/CpuFrequencyReader.kt`, `DeviceModels.kt`, `DeviceRepository.kt`, `ReportSnapshot.kt`, `DiagnosticReport.kt`.
  - `diagnostics/BatteryHistory.kt`, `BenchmarkEngine.kt`, `GpuBenchmark.kt`, `GraphicsInfo.kt`, `DiagnosticResults.kt`, `ReportExporter.kt` (Text/JSON/HTML/PDF/PNG export), `MonitorService.kt`, `DeviceWidget.kt`.
  - `presentation/device/`: Interactive tests for display, multitouch, keys, audio/earpiece/speaker, microphone, camera, flash, vibration, sensors, GPS, Wi-Fi, Bluetooth, USB.
- **Key Limitations Identified**:
  - OEM and Android version restrictions prevent uniform access to battery health, cycle count, and raw sensor/thermal data.
  - Emulator CPU frequencies are virtual and flagged rather than reported as physical MHz.
  - No native backend authentication or REST sync client exists yet (added in Phase 4).
  - Real-device compatibility must be validated across Samsung, Xiaomi, OnePlus, Realme, Vivo, Oppo, Motorola, Nothing, and Pixel hardware.

## Two-Repository Strategy

1. `repairwise-web/` — Monorepo (npm workspaces) containing:
   - `apps/api`: Node.js + Express + TypeScript + Prisma + Zod REST API.
   - `apps/web`: React + Vite + TypeScript + Tailwind CSS + Framer Motion + Lucide React + React Router.
   - `docs/`: Architecture, schema, API, diagnostic engine, Android integration, data sources, security, deployment, and progress tracking.
2. `repairwise-android/` — Fork of `abanana84/abCheck` (untouched during Phase 1; rebranded and API-integrated in Phase 4).

## Development Phases

- **Phase 0 (Done)**: Workspace & abCheck audit, architecture & risk documentation.
- **Phase 1 (Current)**: Web foundation — Prisma schema (33 normalized models), Express REST API with auth/RBAC/Zod/rate-limiting, React frontend with design system, light/dark themes, Beginner/DIY mode toggle, landing page, navigation shell, and automated backend tests.
- **Phase 2**: Device Intelligence — Seed verified manufacturer/model/variant catalog, full device explorer filters, hardware component explorer.
- **Phase 3**: Diagnostic Engine — Dynamic questioning tree, rule-based fault ranking, AI provider abstraction grounded in DB rules, diagnostic reports & history.
- **Phase 4**: Android Integration — Rebrand abCheck to RepairWise Diagnostics, add consent-driven REST report upload to `/api/v1/android/reports`.
- **Phase 5**: Repair Intelligence — Device-specific guides, tools, step-by-step instructions, lithium-ion/ESD safety gates.
- **Phase 6**: Pricing & Spare Parts — INR pricing records with source/date attribution, Check My Repair Quote comparison, spare-parts compatibility engine.
- **Phase 7**: Advanced Features — 3D/exploded views where verified, PDF report export, full Admin CMS workflows.
- **Phase 8**: Testing & Deployment — E2E tests, security audit, Vercel/Render/Supabase deployment.
