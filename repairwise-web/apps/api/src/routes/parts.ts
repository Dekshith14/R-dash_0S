import { Router } from "express";
import { PartCategory, PartCondition, VerificationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { evaluatePartCompatibility } from "../services/compatibilityEngine.js";

export const partsRouter = Router();

partsRouter.get("/", async (req, res, next) => {
  try {
    const categoryParam = typeof req.query.category === "string" ? req.query.category : undefined;
    const conditionParam = typeof req.query.condition === "string" ? req.query.condition : undefined;
    const modelNumber = typeof req.query.modelNumber === "string" ? req.query.modelNumber.trim() : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

    const category =
      categoryParam && Object.values(PartCategory).includes(categoryParam as PartCategory)
        ? (categoryParam as PartCategory)
        : undefined;
    const condition =
      conditionParam && Object.values(PartCondition).includes(conditionParam as PartCondition)
        ? (conditionParam as PartCondition)
        : undefined;

    const parts = await prisma.sparePart.findMany({
      where: {
        verificationStatus: VerificationStatus.PUBLISHED,
        ...(category ? { category } : {}),
        ...(condition ? { condition } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { partNumber: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        compatibilities: {
          include: {
            deviceModel: {
              include: { brand: true, variants: true },
            },
          },
        },
        prices: {
          include: { supplier: true },
        },
      },
      orderBy: { name: "asc" },
    });

    if (modelNumber) {
      const candidates = parts.flatMap((p) =>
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
      res.json({
        parts,
        compatibilityMatches: evaluatePartCompatibility(modelNumber, candidates),
      });
      return;
    }

    res.json({ parts });
  } catch (err) {
    next(err);
  }
});

partsRouter.get("/:id", async (req, res, next) => {
  try {
    const part = await prisma.sparePart.findUnique({
      where: { id: req.params.id },
      include: {
        compatibilities: {
          include: { deviceModel: { include: { brand: true } } },
        },
        prices: {
          include: { supplier: true },
        },
      },
    });

    if (!part) {
      res.status(404).json({ error: "Spare part not found" });
      return;
    }

    res.json({ part });
  } catch (err) {
    next(err);
  }
});
