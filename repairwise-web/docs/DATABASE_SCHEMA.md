# RepairWise — Database Schema Overview

PostgreSQL managed via Prisma ORM (`apps/api/prisma/schema.prisma`).

## Entity Groups (33 Normalized Models)

1. **Identity & Access**
   - `User`, `UserRole` (`USER`, `TECHNICIAN`, `ADMIN`), `AuditLog`
2. **Device Intelligence**
   - `DeviceBrand`, `DeviceModel`, `DeviceVariant`, `DeviceSpecification`, `DeviceImage`
3. **Hardware & Compatibility**
   - `HardwareComponent`, `DeviceComponent`, `ComponentCompatibility`
4. **Diagnostics Engine**
   - `DiagnosticCategory`, `DiagnosticSymptom`, `DiagnosticQuestion`, `DiagnosticAnswer`, `DiagnosticRule`
   - `DiagnosticSession`, `DiagnosticResponse`, `DiagnosticResult`, `DiagnosticMeasurement`
5. **Repair Intelligence**
   - `RepairGuide`, `RepairStep`, `RepairTool`, `RepairPrecaution`, `RepairMedia`
6. **Pricing & Spare Parts**
   - `SparePart`, `SparePartSupplier`, `SparePartPrice`, `RepairPrice`, `RepairQuotation`
7. **User Collections & Governance**
   - `UserSavedDevice`, `UserSavedGuide`, `ContentVerification`

## Design Principles
- Strict foreign keys, unique constraints, composite indexes, and UTC timestamps.
- `JSONB` is used selectively (e.g., rule condition expressions and raw measurement metadata), never as a dump for core relational data.
- Price records require `source`, `supplier`, `location`, `condition`, and `collectedAt`/`updatedAt` timestamps.
- Content verification status follows `DRAFT → PENDING_REVIEW → VERIFIED → PUBLISHED → ARCHIVED`.
