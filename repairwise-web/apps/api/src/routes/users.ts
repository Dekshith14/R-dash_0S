import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

const saveDeviceSchema = z.object({
  deviceModelId: z.string().min(1),
  nickname: z.string().max(60).trim().optional(),
});

const saveGuideSchema = z.object({
  repairGuideId: z.string().min(1),
});

const profileSchema = z.object({
  fullName: z.string().min(2).max(100).trim().optional(),
  preferredMode: z.enum(["beginner", "diy"]).optional(),
});

usersRouter.patch(
  "/profile",
  validateBody(profileSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const updated = await prisma.user.update({
        where: { id: req.user!.sub },
        data: req.body,
        include: { role: true },
      });
      res.json({
        user: {
          id: updated.id,
          email: updated.email,
          fullName: updated.fullName,
          preferredMode: updated.preferredMode,
          role: updated.role.name,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get("/saved-devices", async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.userSavedDevice.findMany({
      where: { userId: req.user!.sub },
      include: {
        deviceModel: {
          include: { brand: true, variants: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ savedDevices: items });
  } catch (err) {
    next(err);
  }
});

usersRouter.post(
  "/saved-devices",
  validateBody(saveDeviceSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const { deviceModelId, nickname } = req.body;
      const saved = await prisma.userSavedDevice.upsert({
        where: {
          userId_deviceModelId: {
            userId: req.user!.sub,
            deviceModelId,
          },
        },
        update: { nickname: nickname ?? null },
        create: {
          userId: req.user!.sub,
          deviceModelId,
          nickname: nickname ?? null,
        },
        include: {
          deviceModel: { include: { brand: true } },
        },
      });
      res.status(201).json({ savedDevice: saved });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.delete("/saved-devices/:deviceModelId", async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.userSavedDevice.deleteMany({
      where: {
        userId: req.user!.sub,
        deviceModelId: String(req.params.deviceModelId),
      },
    });
    res.json({ removed: true });
  } catch (err) {
    next(err);
  }
});

usersRouter.get("/saved-guides", async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.userSavedGuide.findMany({
      where: { userId: req.user!.sub },
      include: {
        repairGuide: {
          include: { deviceModel: { include: { brand: true } }, component: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ savedGuides: items });
  } catch (err) {
    next(err);
  }
});

usersRouter.post(
  "/saved-guides",
  validateBody(saveGuideSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const saved = await prisma.userSavedGuide.upsert({
        where: {
          userId_repairGuideId: {
            userId: req.user!.sub,
            repairGuideId: req.body.repairGuideId,
          },
        },
        update: {},
        create: {
          userId: req.user!.sub,
          repairGuideId: req.body.repairGuideId,
        },
      });
      res.status(201).json({ savedGuide: saved });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get("/quotations", async (req: AuthenticatedRequest, res, next) => {
  try {
    const quotations = await prisma.repairQuotation.findMany({
      where: { userId: req.user!.sub },
      include: { deviceModel: { include: { brand: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ quotations });
  } catch (err) {
    next(err);
  }
});
