import {
  ConfidenceLevel,
  DiagnosticStatus,
  FaultClassification,
} from "@prisma/client";

export interface AnswerInput {
  questionCode: string;
  answerCode: string;
  triggersStop?: boolean;
  isSafetyQuestion?: boolean;
}

export interface MeasurementInput {
  category: string;
  metricKey: string;
  measuredValue: string | null;
  unit?: string | null;
  status: DiagnosticStatus;
  isInferred?: boolean;
  limitations?: string | null;
}

export interface RuleInput {
  id: string;
  name: string;
  componentSlug: string;
  componentName: string;
  conditionJson: unknown;
  classification: FaultClassification;
  baseConfidence: ConfidenceLevel;
  rationale: string;
  recommendedTests: string | null;
  safetyWarning: string | null;
  priority: number;
}

export interface EvaluatedCause {
  componentSlug: string;
  componentName: string;
  title: string;
  classification: FaultClassification;
  confidence: ConfidenceLevel;
  supportingEvidence: string[];
  missingEvidence: string[];
  recommendedTests: string[];
  nextSteps: string;
  isSafetyHalt: boolean;
  score: number;
}

export interface DiagnosticEvaluationOutput {
  isSafetyHalt: boolean;
  safetyMessage: string | null;
  overallConfidence: ConfidenceLevel;
  causes: EvaluatedCause[];
  recommendedAndroidTests: string[];
  limitations: string[];
}

interface RuleCondition {
  anyAnswerCodes?: string[];
  allAnswerCodes?: string[];
  measurementTriggers?: Array<{
    metricKey: string;
    statuses?: DiagnosticStatus[];
    minNumeric?: number;
    maxNumeric?: number;
  }>;
}

const CONFIDENCE_RANK: Record<ConfidenceLevel, number> = {
  LOW: 1,
  MODERATE: 2,
  HIGH: 3,
  PROFESSIONALLY_VERIFIED: 4,
};

function parseRuleCondition(raw: unknown): RuleCondition {
  if (!raw || typeof raw !== "object") return {};
  return raw as RuleCondition;
}

function boostConfidence(
  base: ConfidenceLevel,
  matchedMeasurements: number,
  matchedAnswers: number,
): ConfidenceLevel {
  let rank = CONFIDENCE_RANK[base];
  if (matchedAnswers >= 2) rank = Math.min(3, rank + 1);
  if (matchedMeasurements >= 1 && rank < 3) rank += 1;

  // Rule: Software telemetry and questionnaires alone NEVER produce PROFESSIONALLY_VERIFIED.
  if (rank >= 3) return ConfidenceLevel.HIGH;
  if (rank === 2) return ConfidenceLevel.MODERATE;
  return ConfidenceLevel.LOW;
}

export function evaluateDiagnosticSession(input: {
  symptomSlug?: string;
  answers: AnswerInput[];
  measurements: MeasurementInput[];
  rules: RuleInput[];
  mode: "beginner" | "diy";
}): DiagnosticEvaluationOutput {
  const answerSet = new Set(
    input.answers.map((a) => `${a.questionCode}:${a.answerCode}`),
  );
  const flatAnswerCodes = new Set(input.answers.map((a) => a.answerCode));

  // 1. Critical Safety Gate: battery swelling, burning odor, dangerous heat, or liquid while charging.
  const safetyTriggered = input.answers.some(
    (a) =>
      a.triggersStop ||
      a.answerCode === "swollen_battery" ||
      a.answerCode === "burning_smell" ||
      a.answerCode === "dangerously_hot_charging",
  );

  if (safetyTriggered) {
    return {
      isSafetyHalt: true,
      safetyMessage:
        "CRITICAL SAFETY STOP: Your responses indicate a potential lithium-ion battery or electrical hazard (swelling, extreme heat, or odor). Unplug the charger immediately, power off the device if safe, do not press or puncture the chassis, and visit a qualified repair technician.",
      overallConfidence: ConfidenceLevel.HIGH,
      causes: [
        {
          componentSlug: "battery",
          componentName: "Lithium-Ion Battery",
          title: "Suspected Battery or Power Safety Hazard",
          classification: FaultClassification.SUSPECTED_FAULT,
          confidence: ConfidenceLevel.HIGH,
          supportingEvidence: [
            "User reported physical swelling, extreme thermal buildup, or burning smell.",
          ],
          missingEvidence: ["Physical technician inspection inside ESD-safe workspace."],
          recommendedTests: [
            "Do NOT run stress benchmarks or charge tests.",
            "Power down and inspect professionally.",
          ],
          nextSteps:
            "Stop DIY troubleshooting immediately and arrange professional battery inspection.",
          isSafetyHalt: true,
          score: 100,
        },
      ],
      recommendedAndroidTests: [],
      limitations: [
        "Hardware testing halted for user safety.",
      ],
    };
  }

  const causes: EvaluatedCause[] = [];
  const recommendedTestsSet = new Set<string>();
  const limitations: string[] = [
    "Software diagnostics cannot conclusively verify charging IC or motherboard solder defects without multimeter/thermal inspection.",
  ];

  const unsupportedMetrics = input.measurements.filter(
    (m) => m.status === DiagnosticStatus.UNSUPPORTED || m.measuredValue === null,
  );
  if (unsupportedMetrics.length > 0) {
    limitations.push(
      `${unsupportedMetrics.length} telemetry reading(s) were unavailable or restricted by Android/OEM APIs and were excluded from fault scoring.`,
    );
  }

  // 2. Evaluate structured rules against answers and measured telemetry.
  const sortedRules = [...input.rules].sort((a, b) => a.priority - b.priority);

  for (const rule of sortedRules) {
    const cond = parseRuleCondition(rule.conditionJson);
    const supportingEvidence: string[] = [];
    const missingEvidence: string[] = [];
    let matchedAnswers = 0;
    let matchedMeasurements = 0;

    if (cond.allAnswerCodes && cond.allAnswerCodes.length > 0) {
      const allPresent = cond.allAnswerCodes.every(
        (code) => answerSet.has(code) || flatAnswerCodes.has(code),
      );
      if (!allPresent) continue;
      matchedAnswers += cond.allAnswerCodes.length;
      supportingEvidence.push(
        `Matched diagnostic responses: ${cond.allAnswerCodes.join(", ")}`,
      );
    }

    if (cond.anyAnswerCodes && cond.anyAnswerCodes.length > 0) {
      const hits = cond.anyAnswerCodes.filter(
        (code) => answerSet.has(code) || flatAnswerCodes.has(code),
      );
      if (hits.length > 0) {
        matchedAnswers += hits.length;
        supportingEvidence.push(`Reported indicator(s): ${hits.join(", ")}`);
      }
    }

    if (cond.measurementTriggers && cond.measurementTriggers.length > 0) {
      for (const trig of cond.measurementTriggers) {
        const m = input.measurements.find((item) => item.metricKey === trig.metricKey);
        if (!m || m.measuredValue === null) {
          missingEvidence.push(`Missing measurement: ${trig.metricKey}`);
          continue;
        }
        const num = Number(m.measuredValue);
        const statusHit = trig.statuses?.includes(m.status) ?? false;
        const minHit =
          trig.minNumeric !== undefined && !Number.isNaN(num) && num >= trig.minNumeric;
        const maxHit =
          trig.maxNumeric !== undefined && !Number.isNaN(num) && num <= trig.maxNumeric;

        if (statusHit || minHit || maxHit) {
          matchedMeasurements += 1;
          supportingEvidence.push(
            `Measured ${m.metricKey}: ${m.measuredValue}${m.unit ? ` ${m.unit}` : ""} (${m.status})`,
          );
        }
      }
    } else if (input.measurements.length === 0) {
      missingEvidence.push("No hardware self-check or RepairWise Android telemetry uploaded yet.");
    }

    if (matchedAnswers === 0 && matchedMeasurements === 0) {
      continue;
    }

    // Never elevate to CONFIRMED_FAULT without physical/verified confirmation
    const safeClassification =
      rule.classification === FaultClassification.CONFIRMED_FAULT
        ? FaultClassification.SUSPECTED_FAULT
        : matchedMeasurements > 0 && matchedAnswers >= 2
          ? FaultClassification.SUSPECTED_FAULT
          : rule.classification;

    const confidence = boostConfidence(
      rule.baseConfidence,
      matchedMeasurements,
      matchedAnswers,
    );

    const ruleTests = rule.recommendedTests
      ? rule.recommendedTests.split(";").map((t) => t.trim()).filter(Boolean)
      : [];
    ruleTests.forEach((t) => recommendedTestsSet.add(t));

    const nextSteps =
      input.mode === "diy"
        ? `${rule.rationale} Recommended verification: ${ruleTests.join(", ") || "inspect component connector and test under controlled load"}.`
        : `${rule.rationale} Next step: run the suggested checks or ask a technician to verify ${rule.componentName.toLowerCase()} before approving a full board replacement.`;

    causes.push({
      componentSlug: rule.componentSlug,
      componentName: rule.componentName,
      title: rule.name,
      classification: safeClassification,
      confidence,
      supportingEvidence,
      missingEvidence,
      recommendedTests: ruleTests,
      nextSteps,
      isSafetyHalt: false,
      score: matchedAnswers * 25 + matchedMeasurements * 35 + (100 - rule.priority),
    });
  }

  causes.sort((a, b) => b.score - a.score);

  const overallConfidence: ConfidenceLevel =
    causes.length === 0
      ? ConfidenceLevel.LOW
      : causes[0].confidence;

  if (causes.length === 0) {
    recommendedTestsSet.add("Run full battery, thermal, display, and sensor checks in RepairWise Android");
  }

  return {
    isSafetyHalt: false,
    safetyMessage: null,
    overallConfidence,
    causes,
    recommendedAndroidTests: Array.from(recommendedTestsSet),
    limitations,
  };
}
