import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import {
  ConfidenceLevel,
  DiagnosticStatus,
  FaultClassification,
  PartCondition,
  AvailabilityStatus,
} from "@prisma/client";
import { evaluateDiagnosticSession } from "../services/diagnosticEngine.js";
import { generateGroundedExplanation } from "../services/aiService.js";
import { evaluatePartCompatibility } from "../services/compatibilityEngine.js";
import { compareRepairQuote } from "../services/pricingEngine.js";
import { signAuthToken } from "../lib/jwt.js";
import { createApp } from "../app.js";

const SAMPLE_RULES = [
  {
    id: "r1",
    name: "Battery Degradation / Thermal Resistance",
    componentSlug: "battery",
    componentName: "Lithium-Ion Battery",
    conditionJson: {
      anyAnswerCodes: ["heat_middle_back", "fast_drain_too", "heat_while_charging"],
      measurementTriggers: [{ metricKey: "battery_temp_c", minNumeric: 42 }],
    },
    classification: FaultClassification.POSSIBLE_FAULT,
    baseConfidence: ConfidenceLevel.MODERATE,
    rationale: "Heat concentrated over the battery with high drain suggests battery degradation.",
    recommendedTests: "Run Battery Telemetry in RepairWise Android",
    safetyWarning: null,
    priority: 10,
  },
  {
    id: "r2",
    name: "Charging Port Resistance",
    componentSlug: "charging-port",
    componentName: "Charging Port Sub-Board",
    conditionJson: {
      anyAnswerCodes: ["heat_near_port", "heat_while_charging"],
    },
    classification: FaultClassification.POSSIBLE_FAULT,
    baseConfidence: ConfidenceLevel.LOW,
    rationale: "Heat near USB port may stem from debris or port resistance.",
    recommendedTests: "Inspect USB-C port for lint",
    safetyWarning: null,
    priority: 20,
  },
];

describe("Diagnostic Rule Engine (Phase 3)", () => {
  it("immediately triggers a critical safety halt when battery swelling is reported", () => {
    const out = evaluateDiagnosticSession({
      symptomSlug: "overheating",
      mode: "diy",
      answers: [
        { questionCode: "oh_safety_swelling", answerCode: "swollen_battery", triggersStop: true },
      ],
      measurements: [],
      rules: SAMPLE_RULES,
    });

    assert.equal(out.isSafetyHalt, true);
    assert.ok(out.safetyMessage?.includes("CRITICAL SAFETY STOP"));
    assert.equal(out.causes[0].isSafetyHalt, true);
    assert.equal(out.recommendedAndroidTests.length, 0);
  });

  it("ranks candidate faults using answers + Android telemetry and never fabricates CONFIRMED_FAULT", () => {
    const out = evaluateDiagnosticSession({
      symptomSlug: "overheating",
      mode: "beginner",
      answers: [
        { questionCode: "oh_when", answerCode: "heat_while_charging" },
        { questionCode: "oh_where", answerCode: "heat_middle_back" },
        { questionCode: "oh_drain_update", answerCode: "fast_drain_too" },
      ],
      measurements: [
        {
          category: "battery",
          metricKey: "battery_temp_c",
          measuredValue: "45.5",
          unit: "°C",
          status: DiagnosticStatus.ATTENTION_REQUIRED,
        },
        {
          category: "battery",
          metricKey: "battery_cycle_count",
          measuredValue: null,
          unit: "cycles",
          status: DiagnosticStatus.UNSUPPORTED,
        },
      ],
      rules: SAMPLE_RULES,
    });

    assert.equal(out.isSafetyHalt, false);
    assert.equal(out.causes[0].componentSlug, "battery");
    assert.notEqual(out.causes[0].classification, FaultClassification.CONFIRMED_FAULT);
    assert.equal(out.causes[0].confidence, ConfidenceLevel.HIGH);
    assert.ok(out.limitations.some((l) => l.includes("unavailable or restricted")));
  });

  it("matches rules driven purely by failed browser/hardware check measurements when no questionnaire answer was selected", () => {
    const out = evaluateDiagnosticSession({
      symptomSlug: "overheating",
      mode: "beginner",
      answers: [],
      measurements: [
        {
          category: "battery",
          metricKey: "battery_temp_c",
          measuredValue: "45.0",
          unit: "°C",
          status: DiagnosticStatus.ATTENTION_REQUIRED,
        },
      ],
      rules: SAMPLE_RULES,
    });

    assert.equal(out.isSafetyHalt, false);
    assert.equal(out.causes.length, 1);
    assert.equal(out.causes[0].componentSlug, "battery");
  });
});

describe("AI Provider Abstraction (Phase 3)", () => {
  it("generates grounded deterministic summaries when AI_PROVIDER=none", async () => {
    const evaluation = evaluateDiagnosticSession({
      symptomSlug: "overheating",
      mode: "beginner",
      answers: [{ questionCode: "oh_when", answerCode: "heat_while_charging" }],
      measurements: [],
      rules: SAMPLE_RULES,
    });

    const explanation = await generateGroundedExplanation({
      deviceName: "Samsung Galaxy S23",
      symptomName: "Phone overheating",
      mode: "beginner",
      evaluation,
    });

    assert.equal(explanation.groundedOnly, true);
    assert.equal(explanation.provider, "deterministic-rule-engine");
    assert.ok(explanation.summary.includes("Samsung Galaxy S23"));
  });
});

describe("Spare Parts Compatibility & Pricing Engines (Phase 6)", () => {
  it("matches exact model numbers and distinguishes verified vs unverified parts", () => {
    const results = evaluatePartCompatibility("SM-S911B", [
      {
        sparePartId: "p1",
        partName: "Galaxy S23 OEM Battery",
        partNumber: "EB-BS911ABY",
        condition: PartCondition.GENUINE,
        deviceModelId: "d1",
        deviceModelNumber: "SM-S911B",
        exactVariantCodes: ["SM-S911B/DS-128"],
        exactModelRef: "SM-S911B",
        isVerified: true,
        notes: null,
        prices: [
          {
            supplierName: "Verified Parts Partner",
            priceInr: 1850,
            availability: AvailabilityStatus.IN_STOCK,
            warrantyText: "6 months",
          },
        ],
      },
      {
        sparePartId: "p2",
        partName: "OnePlus 11 Battery",
        partNumber: "BLP951",
        condition: PartCondition.AFTERMARKET,
        deviceModelId: "d2",
        deviceModelNumber: "CPH2447",
        exactVariantCodes: ["CPH2447-8-128"],
        exactModelRef: "CPH2447",
        isVerified: true,
        notes: null,
        prices: [],
      },
    ]);

    assert.equal(results.length, 1);
    assert.equal(results[0].matchType, "EXACT_MODEL_VERIFIED");
    assert.equal(results[0].partNumber, "EB-BS911ABY");
  });

  it("returns INSUFFICIENT_DATA when no verified INR records exist and compares accurately when records exist", () => {
    const emptyRes = compareRepairQuote({
      reportedProblem: "Overheating",
      recommendedRepair: "Motherboard replacement",
      componentName: "Motherboard",
      quotedTotalInr: 3000,
      records: [],
    });

    assert.equal(emptyRes.comparisonStatus, "INSUFFICIENT_DATA");
    assert.equal(emptyRes.marketRangeInr, null);
    assert.ok(emptyRes.questionsForTechnician.length >= 3);

    const comparedRes = compareRepairQuote({
      reportedProblem: "Rapid drain",
      recommendedRepair: "Battery replacement",
      componentName: "Battery",
      quotedTotalInr: 2200,
      quotedLabourInr: 400,
      records: [
        {
          id: "pr1",
          condition: PartCondition.AFTERMARKET,
          componentCostInr: 1200,
          labourCostInr: 500,
          totalCostInr: 1700,
          warrantyText: "3 months",
          location: "Bengaluru",
          source: "Verified Partner Sheet",
          supplierName: "Partner A",
          collectedAt: new Date("2026-11-01"),
        },
        {
          id: "pr2",
          condition: PartCondition.GENUINE,
          componentCostInr: 2100,
          labourCostInr: 500,
          totalCostInr: 2600,
          warrantyText: "6 months",
          location: "Bengaluru",
          source: "OEM Service Rate Card",
          supplierName: "OEM Center",
          collectedAt: new Date("2026-11-01"),
        },
      ],
    });

    assert.equal(comparedRes.comparisonStatus, "COMPARED");
    assert.equal(comparedRes.assessment, "WITHIN_RECORDED_RANGE");
    assert.deepEqual(comparedRes.marketRangeInr, { min: 1700, max: 2600 });
  });
});

describe("Android Consent & Quote HTTP Endpoints (Phase 4 & 6)", () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  it("rejects Android telemetry upload if explicit consentGranted is false", async () => {
    const token = signAuthToken({
      sub: "user_android_1",
      email: "android@repairwise.test",
      role: "USER",
    });

    const res = await fetch(`${baseUrl}/api/v1/diagnostics/sessions/session_1/measurements`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        consentGranted: false,
        measurements: [
          {
            category: "battery",
            metricKey: "battery_percent",
            measuredValue: "50",
            status: "PASSED",
          },
        ],
      }),
    });

    assert.equal(res.status, 400);
  });

  it("evaluates quote-check requests transparently when no deviceModelId records exist", async () => {
    const res = await fetch(`${baseUrl}/api/v1/pricing/quote-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedProblem: "Overheating and battery drain",
        recommendedRepair: "Motherboard replacement",
        componentName: "Motherboard",
        quotedTotalInr: 3000,
      }),
    });

    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      currency: string;
      comparisonStatus: string;
      marketRangeInr: unknown;
    };
    assert.equal(data.currency, "INR");
    assert.equal(data.comparisonStatus, "INSUFFICIENT_DATA");
    assert.equal(data.marketRangeInr, null);
  });
});
