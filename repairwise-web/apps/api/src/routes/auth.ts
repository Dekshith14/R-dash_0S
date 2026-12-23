import { Router } from "express";
import { z } from "zod";
import { UserRoleType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { signAuthToken } from "../lib/jwt.js";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(100).trim(),
  preferredMode: z.enum(["beginner", "diy"]).default("beginner"),
});

const loginSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(1).max(128),
});

authRouter.post(
  "/register",
  authRateLimiter,
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const { email, password, fullName, preferredMode } = req.body;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        res.status(409).json({ error: "An account with this email already exists" });
        return;
      }

      const userRole = await prisma.userRole.upsert({
        where: { name: UserRoleType.USER },
        update: {},
        create: { name: UserRoleType.USER, description: "Standard consumer user" },
      });

      const user = await prisma.user.create({
        data: {
          email,
          passwordHash: hashPassword(password),
          fullName,
          preferredMode,
          roleId: userRole.id,
        },
        include: { role: true },
      });

      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "USER_REGISTERED",
          entityType: "User",
          entityId: user.id,
          ipAddress: req.ip,
        },
      });

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        role: user.role.name,
      });

      res.status(201).json({
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          preferredMode: user.preferredMode,
          role: user.role.name,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  "/login",
  authRateLimiter,
  validateBody(loginSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await prisma.user.findUnique({
        where: { email },
        include: { role: true },
      });

      if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        role: user.role.name,
      });

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          preferredMode: user.preferredMode,
          role: user.role.name,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      include: {
        role: true,
        _count: {
          select: {
            savedDevices: true,
            savedGuides: true,
            sessions: true,
            quotations: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        preferredMode: user.preferredMode,
        role: user.role.name,
        createdAt: user.createdAt,
        counts: user._count,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (_req, res) => {
  res.json({ message: "Logged out. Discard bearer token on client." });
});
