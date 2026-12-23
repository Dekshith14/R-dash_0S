import { Router } from "express";
import { RepairDifficulty, VerificationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export const repairsRouter = Router();

repairsRouter.get("/guides", async (req, res, next) => {
  try {
    const deviceSlug = typeof req.query.deviceSlug === "string" ? req.query.deviceSlug : undefined;
    const difficultyParam = typeof req.query.difficulty === "string" ? req.query.difficulty : undefined;
    const difficulty =
      difficultyParam && Object.values(RepairDifficulty).includes(difficultyParam as RepairDifficulty)
        ? (difficultyParam as RepairDifficulty)
        : undefined;

    const guides = await prisma.repairGuide.findMany({
      where: {
        verificationStatus: VerificationStatus.PUBLISHED,
        ...(deviceSlug ? { deviceModel: { slug: deviceSlug } } : {}),
        ...(difficulty ? { difficulty } : {}),
      },
      include: {
        deviceModel: { include: { brand: true } },
        component: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json({ guides });
  } catch (err) {
    next(err);
  }
});

repairsRouter.get("/guides/:slug", async (req, res, next) => {
  try {
    const guide = await prisma.repairGuide.findUnique({
      where: { slug: req.params.slug },
      include: {
        deviceModel: { include: { brand: true } },
        component: true,
        steps: { orderBy: { stepNumber: "asc" } },
        tools: true,
        precautions: true,
        media: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!guide) {
      res.status(404).json({ error: "Repair guide not found" });
      return;
    }

    res.json({ guide });
  } catch (err) {
    next(err);
  }
});
