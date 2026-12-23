import { AvailabilityStatus, PartCondition } from "@prisma/client";

export interface CompatibilityCandidate {
  sparePartId: string;
  partName: string;
  partNumber: string | null;
  condition: PartCondition;
  deviceModelId: string;
  deviceModelNumber: string;
  exactVariantCodes: string[];
  exactModelRef: string | null;
  isVerified: boolean;
  notes: string | null;
  prices: Array<{
    supplierName: string;
    priceInr: number;
    availability: AvailabilityStatus;
    warrantyText: string | null;
  }>;
}

export interface CompatibilityResult {
  sparePartId: string;
  partName: string;
  partNumber: string | null;
  condition: PartCondition;
  matchType: "EXACT_MODEL_VERIFIED" | "MODEL_MATCH_UNVERIFIED" | "INCOMPATIBLE";
  reason: string;
  prices: CompatibilityCandidate["prices"];
}

export function evaluatePartCompatibility(
  targetModelNumber: string,
  candidates: CompatibilityCandidate[],
): CompatibilityResult[] {
  const normalizedTarget = targetModelNumber.trim().toUpperCase();

  return candidates
    .map((c): CompatibilityResult => {
      const refMatches =
        c.exactModelRef?.trim().toUpperCase() === normalizedTarget ||
        c.deviceModelNumber.trim().toUpperCase() === normalizedTarget ||
        c.exactVariantCodes.some((v) => v.trim().toUpperCase() === normalizedTarget);

      if (refMatches && c.isVerified) {
        return {
          sparePartId: c.sparePartId,
          partName: c.partName,
          partNumber: c.partNumber,
          condition: c.condition,
          matchType: "EXACT_MODEL_VERIFIED",
          reason: `Verified match for model ${targetModelNumber}${c.partNumber ? ` (Part # ${c.partNumber})` : ""}.`,
          prices: c.prices,
        };
      }

      if (refMatches) {
        return {
          sparePartId: c.sparePartId,
          partName: c.partName,
          partNumber: c.partNumber,
          condition: c.condition,
          matchType: "MODEL_MATCH_UNVERIFIED",
          reason:
            "Linked to this model number, but exact revision/part compatibility has not yet passed verification.",
          prices: c.prices,
        };
      }

      return {
        sparePartId: c.sparePartId,
        partName: c.partName,
        partNumber: c.partNumber,
        condition: c.condition,
        matchType: "INCOMPATIBLE",
        reason: `Model ${targetModelNumber} does not match recorded compatibility (${c.deviceModelNumber}).`,
        prices: c.prices,
      };
    })
    .filter((r) => r.matchType !== "INCOMPATIBLE");
}
