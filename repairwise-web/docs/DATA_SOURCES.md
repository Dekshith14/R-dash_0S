# RepairWise — Data Sources & Attribution Policy

## Bulk Open Smartphone Datasets Ingested (`prisma/datasets/`)
1. **Google Play Certified Android Devices (`google_supported_devices.csv`)**:
   - Source: `https://storage.googleapis.com/play_public/supported_devices.csv`
   - Contribution: Official retail brandings, marketing names, internal system codenames, and exact OEM model identifiers (`SM-*`, `CPH*`, `RMX*`, `XT*`, `V*`, `23*`, etc.) mapped to `DeviceModel` and `DeviceVariant` records.
2. **InnoReviews Open Device Data (CC BY 4.0)**:
   - Source: HuggingFace / Zenodo DOI `10.5281/zenodo.23858977` (Snapshot `2026-11-01`), Editor: Baki Billah (`https://innoreviews.com/data`)
   - Files: `ranking-phones.csv` (`1,369` smartphones), `phone-batteries.csv` (`1,104` battery/charging specs), and `antutu-12-vs-11.csv` (`126` chipset entries).
   - Contribution: Verified rated battery capacities (`mAh`), wired charging wattage (`W`), chassis dimensions/weight, release dates, and mobile chipsets.

## Official Manufacturer & Indian Repair Benchmarks (December 2026)
- **Official OEM Portals & Service Disclosures**:
  - Samsung India (`samsung.com/in`), OnePlus India (`oneplus.in`), Xiaomi / Redmi India (`mi.com/in/support/spare-parts-price/`), Apple India Support (`support.apple.com/en-in/iphone/repair`), Realme India (`realme.com/in/support/sparepart-price`), Vivo India (`vivo.com/in/support/spareParts`), Oppo India (`support.oppo.com/in/spare-parts/`), Motorola India (`moto-parts.trackit.co.in`), Nothing India (`in.nothing.tech`).
- **Repairability & Teardown Reference Attribution**:
  - iFixit Galaxy S23 (`4/10`) and Apple iPhone 15 (`7/10`) Repairability Assessments (`ifixit.com`).
- **Indian Component & Service Benchmarks (INR)**:
  - Maxbhi (`maxbhi.com`), TouchLCD Baba (`touchlcdbaba.com`), Cashify Repair (`cashify.in`), iTweak/Buzzmeeh (`itweak.in`).

## Data Integrity Rules
1. Never fabricate missing specifications, diagnostic readings, prices, or stock availability.
2. Every price record stores `source`, `supplier`, `location`, `condition`, and `collectedAt`.
3. Only `VERIFIED` / `PUBLISHED` records appear as verified to consumers.
4. Conceptual hardware block diagrams remain marked `isLocationVerified: false` until physically verified per revision.
