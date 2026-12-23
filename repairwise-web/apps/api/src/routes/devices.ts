import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

export const devicesRouter = Router();

const listQuerySchema = z.object({
  brand: z.string().trim().optional(),
  q: z.string().trim().optional(),
  year: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});

devicesRouter.get("/brands", async (_req, res, next) => {
  try {
    const [brands, totalDevices] = await Promise.all([
      prisma.deviceBrand.findMany({
        orderBy: [{ isPopular: "desc" }, { name: "asc" }],
        include: {
          _count: { select: { devices: true } },
        },
      }),
      prisma.deviceModel.count(),
    ]);
    res.json({ brands, totalDevices });
  } catch (err) {
    next(err);
  }
});

devicesRouter.get("/components", async (_req, res, next) => {
  try {
    const components = await prisma.hardwareComponent.findMany({
      orderBy: { name: "asc" },
    });
    res.json({ components });
  } catch (err) {
    next(err);
  }
});

devicesRouter.get("/", async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query parameters" });
      return;
    }

    const { brand, q, year, page, limit } = parsed.data;
    const where: Record<string, unknown> = {};

    if (brand) {
      where.brand = { slug: brand };
    }
    if (year) {
      where.releaseYear = year;
    }
    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6);
      where.AND = tokens.map((token) => ({
        OR: [
          { name: { contains: token, mode: "insensitive" } },
          { modelNumber: { contains: token, mode: "insensitive" } },
          { brand: { name: { contains: token, mode: "insensitive" } } },
          { variants: { some: { exactModelCode: { contains: token, mode: "insensitive" } } } },
        ],
      }));
    }

    const [total, devices] = await Promise.all([
      prisma.deviceModel.count({ where }),
      prisma.deviceModel.findMany({
        where,
        include: {
          brand: true,
          variants: { take: 6 },
          images: { take: 1 },
        },
        orderBy: [
          { repairPrices: { _count: "desc" } },
          { releaseYear: "desc" },
          { name: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      devices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

devicesRouter.get("/:slug", async (req, res, next) => {
  try {
    const device = await prisma.deviceModel.findUnique({
      where: { slug: req.params.slug },
      include: {
        brand: true,
        variants: true,
        specifications: { orderBy: [{ group: "asc" }, { key: "asc" }] },
        components: { include: { component: true } },
        images: true,
        repairGuides: {
          where: { verificationStatus: "PUBLISHED" },
          select: { id: true, slug: true, title: true, difficulty: true, estimatedMinutes: true },
        },
      },
    });

    if (!device) {
      res.status(404).json({ error: "Device not found" });
      return;
    }

    let components = device.components;
    if (components.length === 0) {
      const globalComponents = await prisma.hardwareComponent.findMany({
        orderBy: { name: "asc" },
      });
      components = globalComponents.map((c) => ({
        id: `global-${c.id}`,
        deviceModelId: device.id,
        componentId: c.id,
        locationDescription:
          "Conceptual subsystem mapping — physical teardown location has not yet been verified for this model.",
        isLocationVerified: false,
        replacementNotes: null,
        knownIssues: null,
        createdAt: device.createdAt,
        component: c,
      }));
    }

    res.json({ device: { ...device, components } });
  } catch (err) {
    next(err);
  }
});
