import { Router } from "express";
import { z } from "zod";
import { DiagnosticStatus, PartCategory, VerificationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { requireAuth, optionalAuth, AuthenticatedRequest } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { DiagnosticEvaluationOutput, evaluateDiagnosticSession } from "../services/diagnosticEngine.js";
import { generateGroundedExplanation } from "../services/aiService.js";
import { evaluatePartCompatibility } from "../services/compatibilityEngine.js";

export const diagnosticsRouter = Router();

const measurementItemSchema = z.object({
  category: z.string().min(1),
  metricKey: z.string().min(1),
  measuredValue: z.string().nullable().optional(),
  unit: z.string().nullable().optional(),
  expectedRange: z.string().nullable().optional(),
  status: z.nativeEnum(DiagnosticStatus).default(DiagnosticStatus.INCONCLUSIVE),
  isInferred: z.boolean().default(false),
  limitations: z.string().nullable().optional(),
});

const createSessionSchema = z.object({
  deviceModelId: z.string().min(1).optional(),
  deviceVariantId: z.string().min(1).optional(),
  symptomSlug: z.string().min(1).optional(),
  reportedDescription: z.string().max(2000).trim().optional(),
  mode: z.enum(["beginner", "diy"]).default("beginner"),
});

const submitResponsesSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answerId: z.string().min(1).optional(),
        freeText: z.string().max(1000).trim().optional(),
      }),
    )
    .min(1),
});

const uploadMeasurementsSchema = z.object({
  consentGranted: z.literal(true, {
    errorMap: () => ({
      message: "Explicit user consent is required before uploading device telemetry.",
    }),
  }),
  sourceApp: z.string().default("repairwise-android"),
  measurements: z.array(measurementItemSchema).min(1).max(200),
});

const runCheckSchema = z.object({
  deviceModelId: z.string().min(1).optional(),
  deviceVariantId: z.string().min(1).optional(),
  symptomSlug: z.string().min(1).optional(),
  reportedDescription: z.string().max(2000).trim().optional(),
  mode: z.enum(["beginner", "diy"]).default("beginner"),
  safetySwellingFlag: z.boolean().optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answerId: z.string().min(1).optional(),
        freeText: z.string().max(1000).trim().optional(),
      }),
    )
    .default([]),
  measurements: z.array(measurementItemSchema).max(60).default([]),
});

async function buildRecommendationsForEvaluation(
  deviceModelId: string | null | undefined,
  evaluation: DiagnosticEvaluationOutput,
) {
  const diagnosedSlugs = evaluation.causes.map((c) => c.componentSlug).filter(Boolean);

  const diagnosedComponents = diagnosedSlugs.length
    ? await prisma.hardwareComponent.findMany({
        where: { slug: { in: diagnosedSlugs } },
        select: { id: true, slug: true, category: true, name: true },
      })
    : [];

  const diagnosedCompIds = diagnosedComponents.map((c) => c.id);
  const diagnosedCategories = Array.from(
    new Set(diagnosedComponents.map((c) => c.category)),
  ) as PartCategory[];

  // In a safety halt, ONLY surface safety protocol guides (never DIY teardowns).
  const guideWhere = evaluation.isSafetyHalt
    ? {
        verificationStatus: VerificationStatus.PUBLISHED,
        slug: "swollen-battery-emergency-protocol",
      }
    : {
        verificationStatus: VerificationStatus.PUBLISHED,
        ...(deviceModelId || diagnosedCompIds.length > 0
          ? {
              OR: [
                ...(deviceModelId && diagnosedCompIds.length > 0
                  ? [{ deviceModelId, componentId: { in: diagnosedCompIds } }]
                  : []),
                ...(diagnosedCompIds.length > 0
                  ? [{ deviceModelId: null, componentId: { in: diagnosedCompIds } }]
                  : []),
                ...(deviceModelId ? [{ deviceModelId }] : []),
              ],
            }
          : {}),
      };

  const repairGuidesRaw = await prisma.repairGuide.findMany({
    where: guideWhere,
    include: {
      deviceModel: { select: { name: true, slug: true, brand: { select: { name: true } } } },
      component: { select: { slug: true, name: true } },
      tools: true,
      precautions: true,
      steps: { orderBy: { stepNumber: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
    take: 6,
  });

  // Sort device-specific guides above general guides
  const repairGuides = repairGuidesRaw.sort((a, b) => {
    const aSpec = a.deviceModelId && a.deviceModelId === deviceModelId ? 0 : 1;
    const bSpec = b.deviceModelId && b.deviceModelId === deviceModelId ? 0 : 1;
    return aSpec - bSpec;
  });

  const deviceRecord = deviceModelId
    ? await prisma.deviceModel.findUnique({
        where: { id: deviceModelId },
        include: { brand: true, variants: true },
      })
    : null;

  const repairPrices = deviceModelId
    ? await prisma.repairPrice.findMany({
        where: {
          deviceModelId,
          verificationStatus: VerificationStatus.PUBLISHED,
          ...(diagnosedCompIds.length > 0 ? { componentId: { in: diagnosedCompIds } } : {}),
        },
        include: {
          component: { select: { slug: true, name: true } },
          supplier: { select: { name: true } },
        },
        orderBy: { totalCostInr: "asc" },
      })
    : [];

  // Fallback: if device has pricing rows on other components (e.g. display/battery) even when current component lacks data
  const otherDevicePrices =
    deviceModelId && repairPrices.length === 0
      ? await prisma.repairPrice.findMany({
          where: { deviceModelId, verificationStatus: VerificationStatus.PUBLISHED },
          include: {
            component: { select: { slug: true, name: true } },
            supplier: { select: { name: true } },
          },
          orderBy: { totalCostInr: "asc" },
          take: 4,
        })
      : [];

  let compatibleParts: Array<{
    sparePartId: string;
    partName: string;
    partNumber: string | null;
    category: PartCategory;
    condition: string;
    matchType: "EXACT_MODEL_VERIFIED" | "MODEL_MATCH_UNVERIFIED" | "INCOMPATIBLE";
    reason: string;
    prices: Array<{
      supplierName: string;
      priceInr: number;
      availability: string;
      warrantyText: string | null;
    }>;
  }> = [];

  if (deviceRecord) {
    const rawParts = await prisma.sparePart.findMany({
      where: {
        verificationStatus: VerificationStatus.PUBLISHED,
        compatibilities: { some: { deviceModelId: deviceRecord.id } },
        ...(diagnosedCategories.length > 0 ? { category: { in: diagnosedCategories } } : {}),
      },
      include: {
        compatibilities: {
          where: { deviceModelId: deviceRecord.id },
          include: { deviceModel: { include: { brand: true, variants: true } } },
        },
        prices: { include: { supplier: true } },
      },
      orderBy: { name: "asc" },
    });

    // If none in the narrow diagnosed category, check all verified compatible parts for that device
    const partsPool =
      rawParts.length > 0
        ? rawParts
        : await prisma.sparePart.findMany({
            where: {
              verificationStatus: VerificationStatus.PUBLISHED,
              compatibilities: { some: { deviceModelId: deviceRecord.id } },
            },
            include: {
              compatibilities: {
                where: { deviceModelId: deviceRecord.id },
                include: { deviceModel: { include: { brand: true, variants: true } } },
              },
              prices: { include: { supplier: true } },
            },
            orderBy: { name: "asc" },
          });

    const catByPartId = new Map(partsPool.map((p) => [p.id, p.category]));
    const candidates = partsPool.flatMap((p) =>
      p.compatibilities.map((c) => ({
        sparePartId: p.id,
        partName: p.name,
        partNumber: p.partNumber,
        condition: p.condition,
        deviceModelId: c.deviceModelId,
        deviceModelNumber: c.deviceModel.modelNumber,
        exactVariantCodes: c.deviceModel.variants.map((v) => v.exactModelCode),
        exactModelRef: c.exactModelRef,
        isVerified: c.isVerified,
        notes: c.notes,
        prices: p.prices.map((pr) => ({
          supplierName: pr.supplier.name,
          priceInr: Number(pr.priceInr),
          availability: pr.availability,
          warrantyText: pr.warrantyText,
        })),
      })),
    );

    compatibleParts = evaluatePartCompatibility(deviceRecord.modelNumber, candidates).map(
      (match) => ({
        ...match,
        category: catByPartId.get(match.sparePartId) ?? PartCategory.OTHER,
      }),
    );
  }

  return {
    diagnosedComponentSlugs: diagnosedSlugs,
    repairGuides: repairGuides.map((g) => ({
      id: g.id,
      slug: g.slug,
      title: g.title,
      difficulty: g.difficulty,
      estimatedMinutes: g.estimatedMinutes,
      problemDescription: g.problemDescription,
      preparationNotes: g.preparationNotes,
      commonMistakes: g.commonMistakes,
      postRepairCheck: g.postRepairCheck,
      sourceAttribution: g.sourceAttribution,
      componentName: g.component?.name ?? null,
      componentSlug: g.component?.slug ?? null,
      isDeviceSpecific: Boolean(g.deviceModelId && g.deviceModelId === deviceModelId),
      tools: g.tools.map((t) => ({ name: t.name, specification: t.specification, isOptional: t.isOptional })),
      precautions: g.precautions.map((p) => ({
        severity: p.severity,
        title: p.title,
        details: p.details,
      })),
      steps: g.steps.map((s) => ({
        stepNumber: s.stepNumber,
        title: s.title,
        instruction: s.instruction,
        warningNote: s.warningNote,
      })),
    })),
    repairPrices: repairPrices.map((p) => ({
      id: p.id,
      componentSlug: p.component.slug,
      componentName: p.component.name,
      condition: p.condition,
      componentCostInr: Number(p.componentCostInr),
      labourCostInr: Number(p.labourCostInr),
      totalCostInr: Number(p.totalCostInr),
      warrantyText: p.warrantyText,
      location: p.location,
      source: p.source,
      supplierName: p.supplier?.name ?? null,
    })),
    otherDevicePrices: otherDevicePrices.map((p) => ({
      id: p.id,
      componentSlug: p.component.slug,
      componentName: p.component.name,
      condition: p.condition,
      componentCostInr: Number(p.componentCostInr),
      labourCostInr: Number(p.labourCostInr),
      totalCostInr: Number(p.totalCostInr),
      warrantyText: p.warrantyText,
      location: p.location,
      source: p.source,
      supplierName: p.supplier?.name ?? null,
    })),
    compatibleParts,
  };
}

diagnosticsRouter.get("/categories", async (_req, res, next) => {
  try {
    const categories = await prisma.diagnosticCategory.findMany({
      include: { symptoms: { orderBy: { sortOrder: "asc" } } },
      orderBy: { name: "asc" },
    });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

diagnosticsRouter.get("/symptoms", async (req, res, next) => {
  try {
    const categorySlug = typeof req.query.category === "string" ? req.query.category : undefined;
    const symptoms = await prisma.diagnosticSymptom.findMany({
      where: categorySlug ? { category: { slug: categorySlug } } : undefined,
      include: { category: true },
      orderBy: { sortOrder: "asc" },
    });
    res.json({ symptoms });
  } catch (err) {
    next(err);
  }
});

diagnosticsRouter.get("/symptoms/:slug/questions", async (req, res, next) => {
  try {
    const symptom = await prisma.diagnosticSymptom.findUnique({
      where: { slug: req.params.slug },
      include: {
        questions: {
          orderBy: { sortOrder: "asc" },
          include: { answers: true },
        },
      },
    });
    if (!symptom) {
      res.status(404).json({ error: "Symptom not found" });
      return;
    }
    res.json({ symptom });
  } catch (err) {
    next(err);
  }
});

/**
 * Instant one-pass diagnostic check available to BOTH guests and signed-in users.
 * Runs hardware measurements + rule evaluation + grounded explanation + actionable fixes & compatible parts.
 */
diagnosticsRouter.post(
  "/run-check",
  optionalAuth,
  validateBody(runCheckSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof runCheckSchema>;

      const symptom = body.symptomSlug
        ? await prisma.diagnosticSymptom.findUnique({ where: { slug: body.symptomSlug } })
        : null;
      if (body.symptomSlug && !symptom) {
        res.status(404).json({ error: "Selected symptom not found" });
        return;
      }

      const deviceModel = body.deviceModelId
        ? await prisma.deviceModel.findUnique({
            where: { id: body.deviceModelId },
            include: { brand: true },
          })
        : null;

      const session = await prisma.diagnosticSession.create({
        data: {
          userId: req.user?.sub ?? null,
          deviceModelId: deviceModel?.id ?? null,
          deviceVariantId: body.deviceVariantId ?? null,
          symptomId: symptom?.id ?? null,
          reportedDescription: body.reportedDescription ?? null,
          mode: body.mode,
          consentForAndroidUpload: body.measurements.length > 0,
        },
      });

      if (body.answers.length > 0) {
        await prisma.diagnosticResponse.createMany({
          data: body.answers.map((a) => ({
            sessionId: session.id,
            questionId: a.questionId,
            answerId: a.answerId ?? null,
            freeText: a.freeText ?? null,
          })),
        });
      }

      if (body.measurements.length > 0) {
        await prisma.diagnosticMeasurement.createMany({
          data: body.measurements.map((m) => ({
            sessionId: session.id,
            category: m.category,
            metricKey: m.metricKey,
            measuredValue: m.measuredValue ?? null,
            unit: m.unit ?? null,
            expectedRange: m.expectedRange ?? null,
            status: m.status,
            isInferred: m.isInferred,
            limitations: m.limitations ?? null,
            sourceApp: "repairwise-web",
          })),
        });
      }

      const hydratedResponses = await prisma.diagnosticResponse.findMany({
        where: { sessionId: session.id },
        include: { question: true, answer: true },
      });

      const rules = symptom
        ? await prisma.diagnosticRule.findMany({
            where: { symptomId: symptom.id, verificationStatus: VerificationStatus.PUBLISHED },
            include: { component: true },
          })
        : [];

      const answerInputs = hydratedResponses
        .filter((r) => r.answer)
        .map((r) => ({
          questionCode: r.question.code,
          answerCode: r.answer!.code,
          triggersStop: r.answer!.triggersStop,
          isSafetyQuestion: r.question.isSafetyQuestion,
        }));

      if (body.safetySwellingFlag) {
        answerInputs.push({
          questionCode: "user_safety_checkbox",
          answerCode: "swollen_battery",
          triggersStop: true,
          isSafetyQuestion: true,
        });
      }

      const evaluation = evaluateDiagnosticSession({
        symptomSlug: symptom?.slug,
        mode: body.mode,
        answers: answerInputs,
        measurements: body.measurements.map((m) => ({
          category: m.category,
          metricKey: m.metricKey,
          measuredValue: m.measuredValue ?? null,
          unit: m.unit ?? null,
          status: m.status,
          isInferred: m.isInferred,
          limitations: m.limitations ?? null,
        })),
        rules: rules.map((r) => ({
          id: r.id,
          name: r.name,
          componentSlug: r.component.slug,
          componentName: r.component.name,
          conditionJson: r.conditionJson,
          classification: r.classification,
          baseConfidence: r.baseConfidence,
          rationale: r.rationale,
          recommendedTests: r.recommendedTests,
          safetyWarning: r.safetyWarning,
          priority: r.priority,
        })),
      });

      const componentsBySlug = new Map(rules.map((r) => [r.component.slug, r.component.id]));

      await prisma.$transaction([
        prisma.diagnosticSession.update({
          where: { id: session.id },
          data: {
            status: evaluation.isSafetyHalt ? "halted_safety" : "completed",
            overallConfidence: evaluation.overallConfidence,
          },
        }),
        ...(evaluation.causes.length > 0
          ? [
              prisma.diagnosticResult.createMany({
                data: evaluation.causes.map((c) => ({
                  sessionId: session.id,
                  componentId: componentsBySlug.get(c.componentSlug) ?? null,
                  title: c.title,
                  classification: c.classification,
                  confidence: c.confidence,
                  supportingEvidence: c.supportingEvidence.join(" | "),
                  missingEvidence: c.missingEvidence.join(" | "),
                  recommendedTests: c.recommendedTests.join(" | "),
                  nextSteps: c.nextSteps,
                  isSafetyHalt: c.isSafetyHalt,
                })),
              }),
            ]
          : []),
      ]);

      const deviceLabel = deviceModel
        ? `${deviceModel.brand.name} ${deviceModel.name}`.trim()
        : undefined;

      const [aiExplanation, recommendations] = await Promise.all([
        generateGroundedExplanation({
          deviceName: deviceLabel,
          symptomName: symptom?.name,
          mode: body.mode,
          evaluation,
        }),
        buildRecommendationsForEvaluation(deviceModel?.id, evaluation),
      ]);

      res.status(201).json({
        sessionId: session.id,
        savedToAccount: Boolean(req.user?.sub),
        evaluation,
        aiExplanation,
        recommendations,
      });
    } catch (err) {
      next(err);
    }
  },
);

diagnosticsRouter.post(
  "/sessions",
  requireAuth,
  validateBody(createSessionSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { deviceModelId, deviceVariantId, symptomSlug, reportedDescription, mode } = req.body;

      let symptomId: string | undefined;
      if (symptomSlug) {
        const symptom = await prisma.diagnosticSymptom.findUnique({
          where: { slug: symptomSlug },
        });
        if (!symptom) {
          res.status(404).json({ error: "Selected symptom not found" });
          return;
        }
        symptomId = symptom.id;
      }

      const session = await prisma.diagnosticSession.create({
        data: {
          userId: req.user!.sub,
          deviceModelId,
          deviceVariantId,
          symptomId,
          reportedDescription,
          mode,
        },
        include: {
          symptom: true,
          deviceModel: { include: { brand: true } },
          deviceVariant: true,
        },
      });

      res.status(201).json({ session });
    } catch (err) {
      next(err);
    }
  },
);

diagnosticsRouter.get("/sessions", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const sessions = await prisma.diagnosticSession.findMany({
      where: { userId: req.user!.sub },
      include: {
        deviceModel: { include: { brand: true } },
        deviceVariant: true,
        symptom: true,
        _count: { select: { measurements: true, results: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

diagnosticsRouter.get("/sessions/:id", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const session = await prisma.diagnosticSession.findUnique({
      where: { id: String(req.params.id) },
      include: {
        deviceModel: { include: { brand: true } },
        deviceVariant: true,
        symptom: true,
        responses: {
          include: { question: true, answer: true },
          orderBy: { createdAt: "asc" },
        },
        measurements: { orderBy: { recordedAt: "desc" } },
        results: { include: { component: true } },
      },
    });

    if (!session || session.userId !== req.user!.sub) {
      res.status(404).json({ error: "Diagnostic session not found" });
      return;
    }

    res.json({ session });
  } catch (err) {
    next(err);
  }
});

diagnosticsRouter.post(
  "/sessions/:id/responses",
  requireAuth,
  validateBody(submitResponsesSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const sessionId = String(req.params.id);
      const session = await prisma.diagnosticSession.findUnique({ where: { id: sessionId } });
      if (!session || session.userId !== req.user!.sub) {
        res.status(404).json({ error: "Diagnostic session not found" });
        return;
      }

      const { answers } = req.body as z.infer<typeof submitResponsesSchema>;

      await prisma.$transaction([
        prisma.diagnosticResponse.deleteMany({
          where: {
            sessionId,
            questionId: { in: answers.map((a) => a.questionId) },
          },
        }),
        prisma.diagnosticResponse.createMany({
          data: answers.map((a) => ({
            sessionId,
            questionId: a.questionId,
            answerId: a.answerId ?? null,
            freeText: a.freeText ?? null,
          })),
        }),
      ]);

      res.status(201).json({ recorded: answers.length });
    } catch (err) {
      next(err);
    }
  },
);

diagnosticsRouter.post(
  "/sessions/:id/evaluate",
  requireAuth,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const sessionId = String(req.params.id);
      const session = await prisma.diagnosticSession.findUnique({
        where: { id: sessionId },
        include: {
          deviceModel: { include: { brand: true } },
          symptom: true,
          responses: { include: { question: true, answer: true } },
          measurements: true,
        },
      });

      if (!session || session.userId !== req.user!.sub) {
        res.status(404).json({ error: "Diagnostic session not found" });
        return;
      }

      const rules = session.symptomId
        ? await prisma.diagnosticRule.findMany({
            where: { symptomId: session.symptomId, verificationStatus: "PUBLISHED" },
            include: { component: true },
          })
        : [];

      const evaluation = evaluateDiagnosticSession({
        symptomSlug: session.symptom?.slug,
        mode: session.mode === "diy" ? "diy" : "beginner",
        answers: session.responses
          .filter((r) => r.answer)
          .map((r) => ({
            questionCode: r.question.code,
            answerCode: r.answer!.code,
            triggersStop: r.answer!.triggersStop,
            isSafetyQuestion: r.question.isSafetyQuestion,
          })),
        measurements: session.measurements.map((m) => ({
          category: m.category,
          metricKey: m.metricKey,
          measuredValue: m.measuredValue,
          unit: m.unit,
          status: m.status,
          isInferred: m.isInferred,
          limitations: m.limitations,
        })),
        rules: rules.map((r) => ({
          id: r.id,
          name: r.name,
          componentSlug: r.component.slug,
          componentName: r.component.name,
          conditionJson: r.conditionJson,
          classification: r.classification,
          baseConfidence: r.baseConfidence,
          rationale: r.rationale,
          recommendedTests: r.recommendedTests,
          safetyWarning: r.safetyWarning,
          priority: r.priority,
        })),
      });

      const componentsBySlug = new Map(rules.map((r) => [r.component.slug, r.component.id]));

      await prisma.$transaction([
        prisma.diagnosticResult.deleteMany({ where: { sessionId } }),
        prisma.diagnosticSession.update({
          where: { id: sessionId },
          data: {
            status: evaluation.isSafetyHalt ? "halted_safety" : "completed",
            overallConfidence: evaluation.overallConfidence,
          },
        }),
        prisma.diagnosticResult.createMany({
          data: evaluation.causes.map((c) => ({
            sessionId,
            componentId: componentsBySlug.get(c.componentSlug) ?? null,
            title: c.title,
            classification: c.classification,
            confidence: c.confidence,
            supportingEvidence: c.supportingEvidence.join(" | "),
            missingEvidence: c.missingEvidence.join(" | "),
            recommendedTests: c.recommendedTests.join(" | "),
            nextSteps: c.nextSteps,
            isSafetyHalt: c.isSafetyHalt,
          })),
        }),
      ]);

      const [aiExplanation, recommendations] = await Promise.all([
        generateGroundedExplanation({
          deviceName: session.deviceModel
            ? `${session.deviceModel.brand.name} ${session.deviceModel.name}`
            : undefined,
          symptomName: session.symptom?.name,
          mode: session.mode === "diy" ? "diy" : "beginner",
          evaluation,
        }),
        buildRecommendationsForEvaluation(session.deviceModelId, evaluation),
      ]);

      res.json({
        sessionId,
        evaluation,
        aiExplanation,
        recommendations,
      });
    } catch (err) {
      next(err);
    }
  },
);

diagnosticsRouter.post(
  "/sessions/:id/measurements",
  requireAuth,
  validateBody(uploadMeasurementsSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const sessionId = String(req.params.id);
      const session = await prisma.diagnosticSession.findUnique({ where: { id: sessionId } });

      if (!session || session.userId !== req.user!.sub) {
        res.status(404).json({ error: "Diagnostic session not found" });
        return;
      }

      const { sourceApp, measurements } = req.body as z.infer<typeof uploadMeasurementsSchema>;

      await prisma.$transaction([
        prisma.diagnosticSession.update({
          where: { id: session.id },
          data: { consentForAndroidUpload: true },
        }),
        prisma.diagnosticMeasurement.createMany({
          data: measurements.map((m) => ({
            sessionId: session.id,
            category: m.category,
            metricKey: m.metricKey,
            measuredValue: m.measuredValue ?? null,
            unit: m.unit ?? null,
            expectedRange: m.expectedRange ?? null,
            status: m.status,
            isInferred: m.isInferred,
            limitations: m.limitations ?? null,
            sourceApp,
          })),
        }),
      ]);

      res.status(201).json({
        message: "Diagnostic measurements recorded with user consent.",
        count: measurements.length,
      });
    } catch (err) {
      next(err);
    }
  },
);
