import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __repairwisePrisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.__repairwisePrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__repairwisePrisma = prisma;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  if (!process.env.DATABASE_URL) {
    return false;
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
