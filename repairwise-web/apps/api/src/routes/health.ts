import { Router } from "express";
import { checkDatabaseConnection } from "../lib/prisma.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const dbConnected = await checkDatabaseConnection();
  res.json({
    service: "repairwise-api",
    status: "ok",
    version: "0.1.0",
    database: dbConnected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});
