<p align="center">
  <img src="docs/repairwise-banner.svg" alt="RepairWise — Smartphone Diagnostics, Repair Intelligence &amp; Spare Parts Platform" width="100%" />
</p>

<p align="center">
  <strong>Stop paying blindly for full motherboard swaps.</strong><br/>
  Diagnose your phone in-browser or via native Android hardware telemetry, pinpoint the suspected fault, check fair Indian repair prices in INR, and match exact OEM spare parts.
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-2456d6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="React 18" src="https://img.shields.io/badge/React-18-1a1916?style=flat-square&logo=react&logoColor=white" />
  <img alt="Express + Prisma" src="https://img.shields.io/badge/Express_%2B_Prisma-PostgreSQL-15803d?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="Kotlin + Jetpack Compose" src="https://img.shields.io/badge/Android-Kotlin_%2B_Compose-3ddc84?style=flat-square&logo=android&logoColor=1a1916" />
  <img alt="Tests 16/16 Passing" src="https://img.shields.io/badge/API_%26_Engine_Tests-16%2F16_Passing-15803d?style=flat-square" />
</p>

---

## Why RepairWise Exists

Suppose a smartphone starts overheating, drains quickly, and slows down. A local repair shop quotes **₹3,000 for a motherboard replacement**. Most consumers have no way to verify whether:

- Background runaway software or full storage is throttling the SoC (**₹0 fix**)
- Lint or port resistance is causing charging heat (**₹0–₹1,500 sub-board fix**)
- A worn lithium-ion cell is causing voltage sag (**₹900–₹2,600 battery swap**)
- An **unverified or overpriced quotation** is hiding actual component vs. labour costs

**RepairWise** replaces guesswork with a **zero-login diagnostic workbench** that checks your device directly, evaluates evidence deterministically, and walks straight into safe fix procedures, verified OEM part numbers, and transparent Indian market pricing in **INR (₹)**.

---

## Core Workflow

```mermaid
flowchart LR
  A["1. Select Device<br/>(3,921 Models · 44 Brands)"] --> B["2. Live Hardware Check &amp; Triage<br/>(Browser Probes + Guided Questions)"]
  B --> C{"Critical Battery<br/>Safety Gate"}
  C -- "Swelling / Burning Odor" --> S["STOP DIY<br/>Emergency Safety Protocol"]
  C -- "Safe to Continue" --> D["3. Probable Fault Verdict<br/>(Possible vs Suspected · Evidence Gap)"]
  D --> E["4. Recommended Fix, Fair INR Cost<br/>&amp; Verified OEM Spare Parts"]
```

### What Makes RepairWise Different

| Principle | How RepairWise Enforces It |
| --- | --- |
| **Zero-Friction Checks** | Run a full diagnosis across all **16 supported symptoms** right from `/` or `/diagnose` without creating an account (`POST /api/v1/diagnostics/run-check`). Optional account sign-in saves history to your dashboard. |
| **Real Browser Hardware Probes** | Test your phone directly via Web APIs: 24-zone Touchscreen Matrix &amp; multi-touch tracker, fullscreen dead-pixel R/G/B/W/B plates, Web Audio L/R speaker sweep, 3s live microphone waveform capture + playback, rear/front camera optics, `DeviceMotionEvent` sensors, and frame-pacing cadence. |
| **No Fabricated Faults or Prices** | `diagnosticEngine.ts` never promotes a fault to `CONFIRMED_FAULT` without physical bench verification. Restricted browser/OEM telemetry stays marked unavailable, and missing prices return `INSUFFICIENT_DATA` instead of guessed numbers. |
| **Grounded AI Explanations** | Deterministic rules and safety gates lead every verdict (`diagnosticEngine.ts`). Optional LLM integration (`aiService.ts`) only translates verified structured JSON findings into **Beginner** plain language or **DIY** technical detail. |
| **Model-Exact Parts &amp; Quotes** | Matches exact OEM codes (e.g., `EB-BS911ABY`, `BLP951`, `BP4Q`, `BM5V`, `NP44`, `NT02`) via `compatibilityEngine.ts` and compares shop quotes item-by-item against recorded Indian part + labour costs. |

---

## Repository Architecture

This repository houses both connected applications communicating strictly through the Express REST API (Android never connects directly to PostgreSQL):

```text
Repairwise/
├── docs/
│   └── repairwise-banner.svg          # Brand vector asset
├── repairwise-web/                    # Web + Backend Monorepo
│   ├── apps/
│   │   ├── web/                       # React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Three.js
│   │   │   └── src/
│   │   │       ├── pages/             # Home, Diagnose (4-step workbench), Hardware Lab, Devices, Guides, Quotes, Parts, Dashboard, Admin
│   │   │       └── components/
│   │   │           ├── diagnostics/   # LiveHardwareChecks (Screen, Touch, Audio, Mic, Camera, Sensors/FPS)
│   │   │           └── devices/       # Interactive HardwareExplorer (Anatomy Pins + iFixit Teardowns)
│   │   └── api/                       # Node.js 20, Express, Zod, Prisma ORM, PostgreSQL
│   │       ├── prisma/
│   │       │   ├── schema.prisma      # 33 normalized models, 10 enums
│   │       │   ├── realDatasets.ts    # Verified OEM battery codes, INR benchmarks, Indian suppliers
│   │       │   ├── ingestDatasets.ts  # Open catalog & verified iFixit media loader
│   │       │   ├── seed.ts            # 44 brands, 16 symptoms, 22 rules, 7 guides
│   │       │   └── datasets/          # Google Play supported_devices, InnoReviews (CC BY 4.0), iFixit curated index
│   │       └── src/
│   │           ├── services/          # diagnosticEngine, aiService, compatibilityEngine, pricingEngine
│   │           ├── routes/            # /api/v1/{health,auth,users,devices,diagnostics,repairs,pricing,parts,admin}
│   │           └── __tests__/         # Unit, security, RBAC & live PostgreSQL e2e suite (16/16 passing)
│   └── docs/                          # ARCHITECTURE, DATABASE_SCHEMA, API_DOCUMENTATION, SECURITY, DEPLOYMENT, DATA_SOURCES
└── repairwise-android/                # Native Android Companion (Kotlin, Jetpack Compose, Material 3)
    └── app/src/main/java/com/abanana/abattery/
        ├── diagnostics/               # Preserved abCheck battery, CPU, display, sensor, audio & export engines
        ├── data/remote/               # Consent-gated REST sync (RepairWiseApiClient.kt, RepairWiseModels.kt)
        └── NOTICE                     # Apache License 2.0 attribution retained from abCheck
```

---

## Quick Start (Web &amp; API)

### Prerequisites
- **Node.js** `>= 20.0.0` and **npm**
- **PostgreSQL** (local instance or [Supabase](https://supabase.com) connection string)

### 1. Configure Environment
Copy the example environment file inside `repairwise-web/`:

```bash
cd repairwise-web
cp .env.example .env
```

Set `DATABASE_URL`, `DIRECT_URL`, and a strong `JWT_SECRET` (optional `AI_PROVIDER` defaults cleanly to `"none"` deterministic explanations).

### 2. Install, Migrate &amp; Seed Real Datasets

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

`db:seed` populates:
- **44 brands &amp; 3,921 smartphone models** (`5,056` variant codes, `6,841` verified specification rows)
- **11 hardware subsystems**, **16 symptoms**, **22 diagnostic rules**, and **7 safety-gated repair guides**
- **8 Indian suppliers &amp; rate cards**, **27 itemized INR repair price records**, and **12 model-verified spare parts**

### 3. Run Development Servers

```bash
# Terminal 1 — Express REST API (http://localhost:4000)
npm run dev:api

# Terminal 2 — Vite React App (http://localhost:5173)
npm run dev:web
```

### 4. Build &amp; Run Automated Tests

```bash
npm run build
npm run test
```

Verified suite in `apps/api/src/__tests__/`:
- **Security &amp; RBAC (`api.test.ts`):** `scrypt` password hashing, JWT role verification, Zod input validation, unauthenticated `401` and non-admin `403` boundaries.
- **Core Engines (`engines.test.ts`):** Critical lithium-ion battery safety halts, measurement-triggered rule matching, grounded AI summaries, model/part compatibility, and transparent INR quote evaluation.
- **Live DB E2E (`e2e-db.test.ts`):** Health -> Auth -> Multi-token Search -> Symptom Triage -> Consented Telemetry -> Evaluation -> Guides -> Compatible Parts -> Guest `run-check` -> Quote Check.

---

## RepairWise Android (`repairwise-android/`)

Built atop open-source **[abCheck](https://github.com/abanana84/abCheck)** (retaining its **Apache License 2.0** headers and [`NOTICE`](repairwise-android/NOTICE)), rebranded cleanly as **RepairWise Diagnostics**:

- Captures hardware readings that web browsers sandbox out: battery temperature (°C), instantaneous charging/discharging current (µA), voltage (mV), available cycle signals, online CPU core frequencies, and hardware sensors without requiring root access.
- Clearly marks OEM-restricted properties as `N/A` or unsupported rather than fabricating numbers.
- Uploads measurements to a RepairWise diagnostic session only after **explicit user consent**.

To build the Android APK locally (requires **JDK 17** and **Android SDK 36**, target min **API 26 / Android 8.0+**):

```bash
cd repairwise-android
./gradlew testDebugUnitTest lintDebug assembleDebug
```

---

## Documentation Index

| Document | Focus |
| --- | --- |
| [ARCHITECTURE.md](repairwise-web/docs/ARCHITECTURE.md) | System topology, shared API boundaries, and repository separation |
| [DATABASE_SCHEMA.md](repairwise-web/docs/DATABASE_SCHEMA.md) | All 33 Prisma PostgreSQL models, enums, indexes, and integrity constraints |
| [API_DOCUMENTATION.md](repairwise-web/docs/API_DOCUMENTATION.md) | Public, consumer, Android sync, and admin REST endpoints |
| [DIAGNOSTIC_ENGINE.md](repairwise-web/docs/DIAGNOSTIC_ENGINE.md) | Safety gates, confidence scoring (`POSSIBLE` vs `SUSPECTED`), and AI grounding rules |
| [ANDROID_INTEGRATION.md](repairwise-web/docs/ANDROID_INTEGRATION.md) | Consent-gated telemetry sync protocol &amp; `abCheck` capability audit |
| [DATA_SOURCES.md](repairwise-web/docs/DATA_SOURCES.md) | Google Play catalog, InnoReviews (CC BY 4.0), iFixit, and Indian pricing sources |
| [SECURITY.md](repairwise-web/docs/SECURITY.md) | Password hashing, JWT RBAC, Helmet/CORS/rate-limiting, and credential hygiene |
| [DEPLOYMENT.md](repairwise-web/docs/DEPLOYMENT.md) | Free-tier deployment architecture (Vercel Web, Render API, Supabase Postgres &amp; Storage) |

---

## Attribution &amp; Safety

- **Safety Notice:** RepairWise enforces immediate stop warnings whenever users report battery swelling, lifting back glass, burning odors, or dangerous overheating. Never attempt DIY repair on a swollen or punctured lithium-ion cell.
- **Open-Source Attribution:** Android diagnostics adapt [abCheck](https://github.com/abanana84/abCheck) under the **Apache License 2.0** (`repairwise-android/LICENSE`, `repairwise-android/NOTICE`). Open hardware spec datasets incorporate Google Play public device records, InnoReviews open datasets (CC BY 4.0), and iFixit public catalog attribution where noted. UI craft follows the `unslop` methodology by Damir Sokolovsky (`@heydamir`, CC BY 4.0).
