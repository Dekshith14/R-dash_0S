import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { prisma } from "../lib/prisma.js";
import { createApp } from "../app.js";

describe("End-to-End Live PostgreSQL Workflow", () => {
  let server: http.Server;
  let baseUrl: string;
  const testEmail = `e2e-${Date.now()}@repairwise.test`;
  let createdUserId: string | null = null;

  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (createdUserId) {
      await prisma.auditLog.deleteMany({ where: { userId: createdUserId } });
      await prisma.diagnosticSession.deleteMany({ where: { userId: createdUserId } });
      await prisma.user.deleteMany({ where: { id: createdUserId } });
    }
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    await prisma.$disconnect();
  });

  it("executes full flow: health -> auth -> device -> symptom -> answers -> android telemetry -> evaluate -> report -> guide -> quote check", async () => {
    // 1. Health
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { database: string };
    assert.equal(health.database, "connected");

    // 2. Register user
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testEmail,
        password: "StrongPassword#2026",
        fullName: "E2E Tester",
        preferredMode: "beginner",
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = (await regRes.json()) as { token: string; user: { id: string } };
    createdUserId = regData.user.id;
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${regData.token}`,
    };

    // 3. Device retrieval
    const devRes = await fetch(`${baseUrl}/api/v1/devices/samsung-galaxy-s23`);
    assert.equal(devRes.status, 200);
    const devData = (await devRes.json()) as {
      device: { id: string; variants: Array<{ id: string }>; components: Array<unknown> };
    };
    assert.ok(devData.device.variants.length >= 1);
    assert.ok(devData.device.components.length >= 5);

    // 4. Symptom questions
    const qRes = await fetch(`${baseUrl}/api/v1/diagnostics/symptoms/overheating/questions`);
    assert.equal(qRes.status, 200);
    const qData = (await qRes.json()) as {
      symptom: {
        questions: Array<{
          id: string;
          code: string;
          answers: Array<{ id: string; code: string }>;
        }>;
      };
    };
    const qSafety = qData.symptom.questions.find((q) => q.code === "oh_safety_swelling")!;
    const qWhen = qData.symptom.questions.find((q) => q.code === "oh_when")!;
    const qWhere = qData.symptom.questions.find((q) => q.code === "oh_where")!;
    const aNoSwell = qSafety.answers.find((a) => a.code === "no_swelling")!;
    const aCharge = qWhen.answers.find((a) => a.code === "heat_while_charging")!;
    const aBack = qWhere.answers.find((a) => a.code === "heat_middle_back")!;

    // 5. Create session
    const sessRes = await fetch(`${baseUrl}/api/v1/diagnostics/sessions`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        deviceModelId: devData.device.id,
        deviceVariantId: devData.device.variants[0].id,
        symptomSlug: "overheating",
        reportedDescription: "Gets warm while fast charging",
        mode: "beginner",
      }),
    });
    assert.equal(sessRes.status, 201);
    const sessData = (await sessRes.json()) as { session: { id: string } };
    const sessionId = sessData.session.id;

    // 6. Submit answers
    const respRes = await fetch(`${baseUrl}/api/v1/diagnostics/sessions/${sessionId}/responses`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        answers: [
          { questionId: qSafety.id, answerId: aNoSwell.id },
          { questionId: qWhen.id, answerId: aCharge.id },
          { questionId: qWhere.id, answerId: aBack.id },
        ],
      }),
    });
    assert.equal(respRes.status, 201);

    // 7. Upload RepairWise Android telemetry with explicit consent
    const measRes = await fetch(
      `${baseUrl}/api/v1/diagnostics/sessions/${sessionId}/measurements`,
      {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          consentGranted: true,
          sourceApp: "repairwise-android",
          measurements: [
            {
              category: "battery",
              metricKey: "battery_temp_c",
              measuredValue: "44.2",
              unit: "°C",
              status: "ATTENTION_REQUIRED",
              isInferred: false,
            },
            {
              category: "battery",
              metricKey: "battery_cycle_count",
              measuredValue: null,
              unit: "cycles",
              status: "UNSUPPORTED",
              isInferred: false,
              limitations: "Restricted by OEM",
            },
          ],
        }),
      },
    );
    assert.equal(measRes.status, 201);

    // 8. Evaluate diagnostic engine + grounded explanation
    const evalRes = await fetch(`${baseUrl}/api/v1/diagnostics/sessions/${sessionId}/evaluate`, {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(evalRes.status, 200);
    const evalData = (await evalRes.json()) as {
      evaluation: {
        isSafetyHalt: boolean;
        overallConfidence: string;
        causes: Array<{ componentSlug: string; classification: string }>;
      };
      aiExplanation: { groundedOnly: boolean };
    };
    assert.equal(evalData.evaluation.isSafetyHalt, false);
    assert.equal(evalData.evaluation.causes[0].componentSlug, "battery");
    assert.notEqual(evalData.evaluation.causes[0].classification, "CONFIRMED_FAULT");
    assert.equal(evalData.aiExplanation.groundedOnly, true);

    // 9. Retrieve saved diagnostic report, repair guide, and quote check
    const reportRes = await fetch(`${baseUrl}/api/v1/diagnostics/sessions/${sessionId}`, {
      headers: authHeaders,
    });
    assert.equal(reportRes.status, 200);

    const guideRes = await fetch(
      `${baseUrl}/api/v1/repairs/guides/safe-charging-port-inspection`,
    );
    assert.equal(guideRes.status, 200);

    const quoteRes = await fetch(`${baseUrl}/api/v1/pricing/quote-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceModelId: devData.device.id,
        componentSlug: "battery",
        reportedProblem: "Overheating while charging",
        recommendedRepair: "Battery replacement",
        componentName: "Battery",
        quotedTotalInr: 3000,
      }),
    });
    assert.equal(quoteRes.status, 200);
    const quoteData = (await quoteRes.json()) as {
      comparisonStatus: string;
      marketRangeInr: { min: number; max: number } | null;
    };
    assert.equal(quoteData.comparisonStatus, "COMPARED");
    assert.ok(quoteData.marketRangeInr !== null);

    const missingQuoteRes = await fetch(`${baseUrl}/api/v1/pricing/quote-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceModelId: devData.device.id,
        componentSlug: "microphone",
        reportedProblem: "Mic muffled",
        recommendedRepair: "Microphone replacement",
        componentName: "Microphone",
        quotedTotalInr: 1200,
      }),
    });
    assert.equal(missingQuoteRes.status, 200);
    const missingQuoteData = (await missingQuoteRes.json()) as { comparisonStatus: string };
    assert.equal(missingQuoteData.comparisonStatus, "INSUFFICIENT_DATA");

    // 10. Multi-token search + guest run-check flow returning fixes, INR costs & exact parts
    const searchRes = await fetch(`${baseUrl}/api/v1/devices?q=Samsung%20Galaxy%20S23`);
    assert.equal(searchRes.status, 200);
    const searchData = (await searchRes.json()) as { devices: Array<{ slug: string }> };
    assert.ok(searchData.devices.some((d) => d.slug === "samsung-galaxy-s23"));

    const guestCheckRes = await fetch(`${baseUrl}/api/v1/diagnostics/run-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceModelId: devData.device.id,
        symptomSlug: "battery-drain",
        mode: "beginner",
        answers: [],
        measurements: [
          {
            category: "battery",
            metricKey: "web_battery_level",
            measuredValue: "22% · Discharging",
            status: "PASSED",
          },
        ],
      }),
    });
    assert.equal(guestCheckRes.status, 201);
    const guestCheckData = (await guestCheckRes.json()) as {
      sessionId: string;
      savedToAccount: boolean;
    };
    assert.equal(guestCheckData.savedToAccount, false);

    // Run touchscreen failure measurement match -> triggers display guide + compatible parts check
    const touchCheckRes = await fetch(`${baseUrl}/api/v1/diagnostics/run-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceModelId: devData.device.id,
        symptomSlug: "touchscreen-malfunction",
        mode: "diy",
        answers: [],
        measurements: [
          {
            category: "display",
            metricKey: "touch_dead_zones",
            measuredValue: "Dead zone (6/24 hit)",
            status: "FAILED",
          },
        ],
      }),
    });
    assert.equal(touchCheckRes.status, 201);
    const touchData = (await touchCheckRes.json()) as {
      sessionId: string;
      evaluation: { causes: Array<{ componentSlug: string }> };
      recommendations: {
        repairGuides: Array<{ slug: string; steps: Array<unknown> }>;
        otherDevicePrices: Array<unknown>;
        compatibleParts: Array<unknown>;
      };
    };
    assert.equal(touchData.evaluation.causes[0].componentSlug, "display");
    assert.ok(touchData.recommendations.repairGuides.length >= 1);
    assert.ok(touchData.recommendations.repairGuides[0].steps.length >= 1);

    await prisma.diagnosticSession.deleteMany({
      where: { id: { in: [guestCheckData.sessionId, touchData.sessionId] } },
    });
  });
});
