import { PartCondition } from "@prisma/client";

export interface VerifiedRepairPriceRecord {
  id: string;
  condition: PartCondition;
  componentCostInr: number;
  labourCostInr: number;
  totalCostInr: number;
  warrantyText: string | null;
  location: string;
  source: string;
  supplierName: string | null;
  collectedAt: Date;
}

export interface QuoteComparisonInput {
  reportedProblem: string;
  recommendedRepair: string;
  componentName: string;
  quotedTotalInr: number;
  quotedLabourInr?: number;
  records: VerifiedRepairPriceRecord[];
}

export interface QuoteComparisonOutput {
  currency: "INR";
  comparisonStatus: "INSUFFICIENT_DATA" | "COMPARED";
  assessment:
    | "WITHIN_RECORDED_RANGE"
    | "ABOVE_RECORDED_RANGE"
    | "BELOW_RECORDED_RANGE"
    | "UNVERIFIED";
  message: string;
  quotedTotalInr: number;
  marketRangeInr: { min: number; max: number } | null;
  componentRangeInr: { min: number; max: number } | null;
  labourRangeInr: { min: number; max: number } | null;
  records: VerifiedRepairPriceRecord[];
  questionsForTechnician: string[];
  informationGaps: string[];
}

export function compareRepairQuote(
  input: QuoteComparisonInput,
): QuoteComparisonOutput {
  if (input.records.length === 0) {
    return {
      currency: "INR",
      comparisonStatus: "INSUFFICIENT_DATA",
      assessment: "UNVERIFIED",
      message:
        "No verified repair price records exist yet for this exact device and component. RepairWise does not fabricate market prices or accuse repair shops of overcharging without verified records.",
      quotedTotalInr: input.quotedTotalInr,
      marketRangeInr: null,
      componentRangeInr: null,
      labourRangeInr: null,
      records: [],
      questionsForTechnician: [
        "What specific diagnostic test proved this component failed rather than a battery, cable, port, or software issue?",
        "Is the quoted part genuine OEM, refurbished, or aftermarket, and what written warranty is provided?",
        "Can you share an itemized split between the component price and labour charges?",
        "Will the replaced component be returned to me after repair?",
      ],
      informationGaps: [
        "Verified component cost record for this exact model",
        "Regional labour benchmark in INR",
      ],
    };
  }

  const totals = input.records.map((r) => r.totalCostInr);
  const compCosts = input.records.map((r) => r.componentCostInr);
  const labourCosts = input.records.map((r) => r.labourCostInr);

  const minTotal = Math.min(...totals);
  const maxTotal = Math.max(...totals);

  let assessment: QuoteComparisonOutput["assessment"] = "WITHIN_RECORDED_RANGE";
  let message = `Quoted ₹${input.quotedTotalInr} falls within the recorded INR range (₹${minTotal}–₹${maxTotal}).`;

  if (input.quotedTotalInr > maxTotal) {
    assessment = "ABOVE_RECORDED_RANGE";
    message = `Quoted ₹${input.quotedTotalInr} is higher than currently recorded reference prices (₹${minTotal}–₹${maxTotal}). Higher quotes can still reflect genuine OEM sourcing, rush service, or micro-soldering complexity — ask for an itemized breakdown.`;
  } else if (input.quotedTotalInr < minTotal) {
    assessment = "BELOW_RECORDED_RANGE";
    message = `Quoted ₹${input.quotedTotalInr} is below currently recorded reference prices (₹${minTotal}–₹${maxTotal}). Verify part condition (aftermarket vs genuine) and warranty coverage before proceeding.`;
  }

  return {
    currency: "INR",
    comparisonStatus: "COMPARED",
    assessment,
    message,
    quotedTotalInr: input.quotedTotalInr,
    marketRangeInr: { min: minTotal, max: maxTotal },
    componentRangeInr: {
      min: Math.min(...compCosts),
      max: Math.max(...compCosts),
    },
    labourRangeInr: {
      min: Math.min(...labourCosts),
      max: Math.max(...labourCosts),
    },
    records: input.records,
    questionsForTechnician: [
      "Does this quote use a genuine OEM, aftermarket, or refurbished replacement part?",
      "What warranty period covers both the component and labour?",
      "Does the repair preserve dust/water resistance seals where applicable?",
    ],
    informationGaps:
      input.quotedLabourInr === undefined
        ? ["Labour portion was not itemized in the user's quote."]
        : [],
  };
}
