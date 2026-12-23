import { Router } from "express";
import { z } from "zod";
import {
  PartCategory,
  PartCondition,
  RepairDifficulty,
  UserRoleType,
  VerificationStatus,
} from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole, AuthenticatedRequest } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole(UserRoleType.ADMIN));

const createBrandSchema = z.object({
  name: z.string().min(2).max(80).trim(),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  country: z.string().max(80).trim().optional(),
  websiteUrl: z.string().url().optional(),
  isPopular: z.boolean().default(false),
});

const createDeviceSchema = z.object({
  brandId: z.string().min(1),
  name: z.string().min(2).max(120).trim(),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/),
  modelNumber: z.string().min(2).max(60).trim(),
  releaseYear: z.coerce.number().int().min(2012).max(2035),
  operatingSystem: z.string().min(2).max(100).trim(),
  chipset: z.string().max(120).trim().optional(),
  sourceUrl: z.string().url().optional(),
  repairabilityNotes: z.string().max(1000).trim().optional(),
  verificationStatus: z.nativeEnum(VerificationStatus).default(VerificationStatus.DRAFT),
});

const createSupplierSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  websiteUrl: z.string().url().optional(),
  location: z.string().max(120).trim().optional(),
  isVerified: z.boolean().default(false),
  notes: z.string().max(500).trim().optional(),
});

const createRepairPriceSchema = z.object({
  deviceModelId: z.string().min(1),
  componentId: z.string().min(1),
  supplierId: z.string().optional(),
  condition: z.nativeEnum(PartCondition).default(PartCondition.AFTERMARKET),
  componentCostInr: z.number().nonnegative(),
  labourCostInr: z.number().nonnegative(),
  warrantyText: z.string().max(120).trim().optional(),
  location: z.string().min(2).max(120).trim(),
  source: z.string().min(2).max(200).trim(),
  verificationStatus: z.nativeEnum(VerificationStatus).default(VerificationStatus.DRAFT),
});

const createSparePartSchema = z.object({
  name: z.string().min(2).max(160).trim(),
  category: z.nativeEnum(PartCategory),
  partNumber: z.string().max(100).trim().optional(),
  manufacturer: z.string().max(100).trim().optional(),
  description: z.string().max(1000).trim().optional(),
  condition: z.nativeEnum(PartCondition).default(PartCondition.AFTERMARKET),
  verificationStatus: z.nativeEnum(VerificationStatus).default(VerificationStatus.DRAFT),
});

const createGuideSchema = z.object({
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/),
  title: z.string().min(4).max(200).trim(),
  deviceModelId: z.string().optional(),
  componentId: z.string().optional(),
  problemDescription: z.string().min(10).max(2000).trim(),
  difficulty: z.nativeEnum(RepairDifficulty).default(RepairDifficulty.INTERMEDIATE),
  estimatedMinutes: z.coerce.number().int().positive().optional(),
  sourceAttribution: z.string().max(250).trim().optional(),
  verificationStatus: z.nativeEnum(VerificationStatus).default(VerificationStatus.DRAFT),
});

const verifyStatusSchema = z.object({
  entityType: z.enum(["DeviceModel", "RepairGuide", "RepairPrice", "SparePart", "DiagnosticRule"]),
  entityId: z.string().min(1),
  status: z.nativeEnum(VerificationStatus),
  reviewNotes: z.string().max(500).trim().optional(),
});

adminRouter.get("/overview", async (_req, res, next) => {
  try {
    const [brands, devices, symptoms, guides, parts, repairPrices, pendingReviews] =
      await Promise.all([
        prisma.deviceBrand.count(),
        prisma.deviceModel.count(),
        prisma.diagnosticSymptom.count(),
        prisma.repairGuide.count(),
        prisma.sparePart.count(),
        prisma.repairPrice.count(),
        prisma.contentVerification.count({ where: { status: VerificationStatus.PENDING_REVIEW } }),
      ]);

    res.json({
      overview: {
        brands,
        devices,
        symptoms,
        guides,
        parts,
        repairPrices,
        pendingReviews,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/brands", validateBody(createBrandSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const brand = await prisma.deviceBrand.create({ data: req.body });
    await prisma.auditLog.create({
      data: { userId: req.user!.sub, action: "BRAND_CREATED", entityType: "DeviceBrand", entityId: brand.id, ipAddress: req.ip },
    });
    res.status(201).json({ brand });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/devices", validateBody(createDeviceSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const device = await prisma.deviceModel.create({ data: req.body });
    await prisma.auditLog.create({
      data: { userId: req.user!.sub, action: "DEVICE_CREATED", entityType: "DeviceModel", entityId: device.id, ipAddress: req.ip },
    });
    res.status(201).json({ device });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/suppliers", validateBody(createSupplierSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const supplier = await prisma.sparePartSupplier.create({ data: req.body });
    await prisma.auditLog.create({
      data: { userId: req.user!.sub, action: "SUPPLIER_CREATED", entityType: "SparePartSupplier", entityId: supplier.id, ipAddress: req.ip },
    });
    res.status(201).json({ supplier });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/repair-prices", validateBody(createRepairPriceSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = req.body as z.infer<typeof createRepairPriceSchema>;
    const price = await prisma.repairPrice.create({
      data: {
        ...data,
        totalCostInr: data.componentCostInr + data.labourCostInr,
        collectedAt: new Date(),
      },
    });
    await prisma.auditLog.create({
      data: { userId: req.user!.sub, action: "REPAIR_PRICE_CREATED", entityType: "RepairPrice", entityId: price.id, ipAddress: req.ip },
    });
    res.status(201).json({ repairPrice: price });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/parts", validateBody(createSparePartSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const part = await prisma.sparePart.create({ data: req.body });
    await prisma.auditLog.create({
      data: { userId: req.user!.sub, action: "SPARE_PART_CREATED", entityType: "SparePart", entityId: part.id, ipAddress: req.ip },
    });
    res.status(201).json({ part });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/guides", validateBody(createGuideSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const guide = await prisma.repairGuide.create({ data: req.body });
    await prisma.auditLog.create({
      data: { userId: req.user!.sub, action: "REPAIR_GUIDE_CREATED", entityType: "RepairGuide", entityId: guide.id, ipAddress: req.ip },
    });
    res.status(201).json({ guide });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/verify", validateBody(verifyStatusSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { entityType, entityId, status, reviewNotes } = req.body as z.infer<typeof verifyStatusSchema>;

    if (entityType === "DeviceModel") {
      await prisma.deviceModel.update({ where: { id: entityId }, data: { verificationStatus: status } });
    } else if (entityType === "RepairGuide") {
      await prisma.repairGuide.update({ where: { id: entityId }, data: { verificationStatus: status } });
    } else if (entityType === "RepairPrice") {
      await prisma.repairPrice.update({ where: { id: entityId }, data: { verificationStatus: status } });
    } else if (entityType === "SparePart") {
      await prisma.sparePart.update({ where: { id: entityId }, data: { verificationStatus: status } });
    } else if (entityType === "DiagnosticRule") {
      await prisma.diagnosticRule.update({ where: { id: entityId }, data: { verificationStatus: status } });
    }

    const verification = await prisma.contentVerification.create({
      data: {
        entityType,
        entityId,
        status,
        reviewerId: req.user!.sub,
        reviewNotes: reviewNotes ?? null,
        reviewedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.sub,
        action: `CONTENT_STATUS_${status}`,
        entityType,
        entityId,
        ipAddress: req.ip,
      },
    });

    res.json({ verification });
  } catch (err) {
    next(err);
  }
});
