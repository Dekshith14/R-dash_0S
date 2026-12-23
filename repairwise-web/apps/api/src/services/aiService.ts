import { z } from "zod";
import { DiagnosticEvaluationOutput } from "./diagnosticEngine.js";

export interface AiExplanationRequest {
  deviceName?: string;
  symptomName?: string;
  mode: "beginner" | "diy";
  evaluation: DiagnosticEvaluationOutput;
}

export interface AiExplanationResult {
  provider: string;
  groundedOnly: true;
  summary: string;
  keyTakeaways: string[];
  disclaimer: string;
}

const aiJsonSchema = z.object({
  summary: z.string().min(10).max(1200),
  keyTakeaways: z.array(z.string().min(3).max(300)).min(1).max(6),
});

export function buildDeterministicSummary(req: AiExplanationRequest): AiExplanationResult {
  const { evaluation, mode, deviceName, symptomName } = req;

  if (evaluation.isSafetyHalt) {
    return {
      provider: "deterministic-rule-engine",
      groundedOnly: true,
      summary:
        evaluation.safetyMessage ||
        "Potential battery or electrical safety hazard detected. Stop troubleshooting and consult a qualified repair specialist.",
      keyTakeaways: [
        "Do not charge or apply pressure to the device.",
        "Power down safely and seek professional inspection.",
      ],
      disclaimer:
        "Safety halts are enforced deterministically by RepairWise diagnostic rules.",
    };
  }

  const top = evaluation.causes[0];
  const target = deviceName ? `for ${deviceName}` : "for your device";
  const issue = symptomName ? `regarding "${symptomName}"` : "";

  if (!top) {
    return {
      provider: "deterministic-rule-engine",
      groundedOnly: true,
      summary: `Insufficient evidence ${target} ${issue} to narrow down a specific hardware component. Collect contextual answers and run supported RepairWise Android tests before authorizing any replacement.`,
      keyTakeaways: [
        "No component has been confirmed faulty.",
        ...(evaluation.recommendedAndroidTests.length > 0
          ? [`Recommended checks: ${evaluation.recommendedAndroidTests.join("; ")}`]
          : []),
      ],
      disclaimer:
        "Summary generated directly from structured diagnostic rules without external AI speculation.",
    };
  }

  const modeTone =
    mode === "diy"
      ? `Primary candidate (${top.classification.replace("_", " ").toLowerCase()}, ${top.confidence.toLowerCase()} confidence): ${top.componentName}. ${top.nextSteps}`
      : `Based on your answers${evaluation.causes.length > 1 ? " and rule checks" : ""}, the most likely area to inspect ${target} is the ${top.componentName} (${top.confidence.toLowerCase()} confidence — not yet confirmed faulty).`;

  return {
    provider: "deterministic-rule-engine",
    groundedOnly: true,
    summary: modeTone,
    keyTakeaways: [
      `Top ranked area: ${top.componentName} (${top.classification})`,
      ...top.supportingEvidence.slice(0, 2),
      ...top.missingEvidence.slice(0, 2),
    ],
    disclaimer:
      "Verified technical facts come from structured RepairWise rules and measured telemetry. Faults remain suspected until physically verified.",
  };
}

export async function generateGroundedExplanation(
  req: AiExplanationRequest,
): Promise<AiExplanationResult> {
  const provider = (process.env.AI_PROVIDER || "none").toLowerCase();
  const apiKey = process.env.AI_API_KEY || "";

  if (provider === "none" || !apiKey) {
    return buildDeterministicSummary(req);
  }

  if (provider === "openai_compatible") {
    const endpoint =
      process.env.AI_BASE_URL || "https://api.openai.com/v1/chat/completions";
    const model = process.env.AI_MODEL || "gpt-4o-mini";

    const groundedPayload = {
      device: req.deviceName || "Unspecified device",
      symptom: req.symptomName || "Unspecified symptom",
      mode: req.mode,
      isSafetyHalt: req.evaluation.isSafetyHalt,
      overallConfidence: req.evaluation.overallConfidence,
      causes: req.evaluation.causes.slice(0, 4).map((c) => ({
        component: c.componentName,
        classification: c.classification,
        confidence: c.confidence,
        supportingEvidence: c.supportingEvidence,
        missingEvidence: c.missingEvidence,
      })),
      limitations: req.evaluation.limitations,
    };

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You are RepairWise Explainer. Summarize ONLY the provided structured JSON evidence in plain language (Beginner) or concise technical language (DIY). NEVER invent specifications, prices, part numbers, measurements, or confirmed faults. Respond as JSON: {"summary": string, "keyTakeaways": string[]}.',
            },
            {
              role: "user",
              content: JSON.stringify(groundedPayload),
            },
          ],
        }),
      });
      clearTimeout(timer);

      if (!response.ok) {
        return buildDeterministicSummary(req);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = data.choices?.[0]?.message?.content;
      if (!rawContent) return buildDeterministicSummary(req);

      const parsed = aiJsonSchema.safeParse(JSON.parse(rawContent));
      if (!parsed.success) return buildDeterministicSummary(req);

      return {
        provider: `ai:${model}`,
        groundedOnly: true,
        summary: parsed.data.summary,
        keyTakeaways: parsed.data.keyTakeaways,
        disclaimer:
          "AI summary is strictly grounded in RepairWise rule output and cannot override safety or fault classifications.",
      };
    } catch {
      return buildDeterministicSummary(req);
    }
  }

  return buildDeterministicSummary(req);
}
