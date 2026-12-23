import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { devicesRouter } from "./routes/devices.js";
import { diagnosticsRouter } from "./routes/diagnostics.js";
import { repairsRouter } from "./routes/repairs.js";
import { pricingRouter } from "./routes/pricing.js";
import { partsRouter } from "./routes/parts.js";
import { adminRouter } from "./routes/admin.js";
import { usersRouter } from "./routes/users.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", apiRateLimiter);

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/devices", devicesRouter);
  app.use("/api/v1/diagnostics", diagnosticsRouter);
  app.use("/api/v1/repairs", repairsRouter);
  app.use("/api/v1/pricing", pricingRouter);
  app.use("/api/v1/parts", partsRouter);
  app.use("/api/v1/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
