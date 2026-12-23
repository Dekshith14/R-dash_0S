import { Router } from "express";
import { z } from "zod";
import { VerificationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { validateBody } from "../middleware/validate.js";
import { compareRepairQuote } from "../services/pricingEngine.js";

export const pricingRouter = Router();

const quoteCheckSchema = z.object({
  deviceModelId: z.string().min(1).optional(),
  componentSlug: z.string().min(1).optional(),
  reportedProblem: z.string().min(2).max(500).trim(),
  recommendedRepair: z.string().min(2).max(500).trim(),
  componentName: z.string().min(2).max(200).trim(),
  quotedTotalInr: z.number().nonnegative(),
  quotedLabourInr: z.number().nonnegative().optional(),
  shopLocation: z.string().max(200).trim().optional(),
});

pricingRouter.get("/repairs", async (req, res, next) => {
  try {
    const deviceSlug = typeof req.query.deviceSlug === "string" ? req.query.deviceSlug : undefined;
    const records = await prisma.repairPrice.findMany({
      where: {
        verificationStatus: VerificationStatus.PUBLISHED,
        ...(deviceSlug ? { deviceModel: { slug: deviceSlug } } : {}),
      },
      include: {
        deviceModel: { include: { brand: true } },
        component: true,
        supplier: true,
      },
      orderBy: { collectedAt: "desc" },
    });

    res.json({ currency: "INR", records });
  } catch (err) {
    next(err);
  }
});

pricingRouter.post("/quote-check", validateBody(quoteCheckSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof quoteCheckSchema>;

    const matchedPrices = body.deviceModelId
      ? await prisma.repairPrice.findMany({
          where: {
            deviceModelId: body.deviceModelId,
            verificationStatus: VerificationStatus.PUBLISHED,
            ...(body.componentSlug ? { component: { slug: body.componentSlug } } : {}),
          },
          include: { component: true, supplier: true },
        })
      : [];

    const comparison = compareRepairQuote({
      reportedProblem: body.reportedProblem,
      recommendedRepair: body.recommendedRepair,
      componentName: body.componentName,
      quotedTotalInr: body.quotedTotalInr,
      quotedLabourInr: body.quotedLabourInr,
      records: matchedPrices.map((p) => ({
        id: p.id,
        condition: p.condition,
        componentCostInr: Number(p.componentCostInr),
        labourCostInr: Number(p.labourCostInr),
        totalCostInr: Number(p.totalCostInr),
        warrantyText: p.warrantyText,
        location: p.location,
        source: p.source,
        supplierName: p.supplier?.name ?? null,
        collectedAt: p.collectedAt,
      })),
    });

    res.json(comparison);
  } catch (err) {
    next(err);
  }
});
