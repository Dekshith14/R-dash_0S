import React, { useEffect, useState } from "react";
import { HelpCircle, IndianRupee, Info } from "lucide-react";
import { apiFetch } from "../lib/api";
import { formatDeviceTitle, formatInr } from "../lib/utils";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";

interface DeviceOption {
  id: string;
  name: string;
  slug: string;
  modelNumber: string;
  brand: { name: string };
}

interface QuoteCheckResponse {
  currency: "INR";
  comparisonStatus: "INSUFFICIENT_DATA" | "COMPARED";
  assessment: string;
  message: string;
  quotedTotalInr: number;
  marketRangeInr: { min: number; max: number } | null;
  componentRangeInr: { min: number; max: number } | null;
  labourRangeInr: { min: number; max: number } | null;
  records: Array<{
    id: string;
    condition: string;
    componentCostInr: number;
    labourCostInr: number;
    totalCostInr: number;
    warrantyText: string | null;
    location: string;
    source: string;
    supplierName: string | null;
  }>;
  questionsForTechnician: string[];
  informationGaps: string[];
}

export function CostCheckerPage() {
  const [devices, setDevices] = useState<DeviceOption[]>([]);
  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceModelId, setDeviceModelId] = useState("");
  const [componentSlug, setComponentSlug] = useState("battery");
  const [reportedProblem, setReportedProblem] = useState("Phone overheating and rapid battery drain");
  const [recommendedRepair, setRecommendedRepair] = useState("Motherboard replacement");
  const [componentName, setComponentName] = useState("Battery");
  const [quotedTotalInr, setQuotedTotalInr] = useState("3000");
  const [quotedLabourInr, setQuotedLabourInr] = useState("");
  const [shopLocation, setShopLocation] = useState("");
  const [result, setResult] = useState<QuoteCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams({ limit: "40" });
    if (deviceQuery.trim()) params.set("q", deviceQuery.trim());
    apiFetch<{ devices: DeviceOption[] }>(`/devices?${params.toString()}`)
      .then((res) => {
        setDevices(res.devices);
        if (!deviceQuery.trim()) {
          const s23 = res.devices.find((d) => d.slug === "samsung-galaxy-s23");
          if (s23) setDeviceModelId(s23.id);
          else if (res.devices.length > 0) setDeviceModelId(res.devices[0].id);
        } else if (res.devices.length > 0) {
          setDeviceModelId(res.devices[0].id);
        }
      })
      .catch(() => {});
  }, [deviceQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<QuoteCheckResponse>("/pricing/quote-check", {
        method: "POST",
        body: JSON.stringify({
          deviceModelId: deviceModelId || undefined,
          componentSlug: componentSlug || undefined,
          reportedProblem,
          recommendedRepair,
          componentName,
          quotedTotalInr: Number(quotedTotalInr),
          quotedLabourInr: quotedLabourInr ? Number(quotedLabourInr) : undefined,
          shopLocation: shopLocation || undefined,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate quotation");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-6 py-12 lg:px-8">
      <div className="border-b border-[var(--p-hairline)] pb-6">
        <h1 className="text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
          Check My Repair Quote
        </h1>
        <p className="mt-1 text-[16px] text-ink-secondary">
          Compare a shop quotation in INR against verified Indian component and labour records.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-ink-primary">
                Smartphone model
              </label>
              <input
                type="search"
                value={deviceQuery}
                onChange={(e) => setDeviceQuery(e.target.value)}
                placeholder="Filter 3,900+ models (Galaxy S24, OnePlus 11, Pixel 8)"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[13px] text-ink-primary placeholder:text-ink-muted"
              />
              <select
                value={deviceModelId}
                onChange={(e) => setDeviceModelId(e.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
              >
                <option value="">Other / unlisted model</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {formatDeviceTitle(d.brand.name, d.name)} ({d.modelNumber})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink-primary">
                Component being compared
              </label>
              <select
                value={componentSlug}
                onChange={(e) => {
                  setComponentSlug(e.target.value);
                  setComponentName(e.target.options[e.target.selectedIndex].text);
                }}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
              >
                <option value="battery">Battery</option>
                <option value="display">Display Assembly</option>
                <option value="motherboard">Motherboard</option>
                <option value="charging-port">Charging Port Sub-Board</option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink-primary">
                Reported problem
              </label>
              <input
                required
                value={reportedProblem}
                onChange={(e) => setReportedProblem(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink-primary">
                Technician&apos;s recommended repair
              </label>
              <input
                required
                value={recommendedRepair}
                onChange={(e) => setRecommendedRepair(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-ink-primary">
                  Quoted total (INR)
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  value={quotedTotalInr}
                  onChange={(e) => setQuotedTotalInr(e.target.value)}
                  className="tabular mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 font-mono text-[14px] text-ink-primary"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-ink-primary">
                  Labour (optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={quotedLabourInr}
                  onChange={(e) => setQuotedLabourInr(e.target.value)}
                  placeholder="500"
                  className="tabular mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 font-mono text-[14px] text-ink-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink-primary">
                City / area (optional)
              </label>
              <input
                value={shopLocation}
                onChange={(e) => setShopLocation(e.target.value)}
                placeholder="Bengaluru, Delhi NCR, Mumbai"
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
              />
            </div>

            {error && <p className="text-[13px] text-[var(--p-danger)]">{error}</p>}

            <Button type="submit" disabled={submitting} className="w-full">
              <IndianRupee className="h-4 w-4" strokeWidth={1.5} />
              {submitting ? "Checking records..." : "Compare quote"}
            </Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-7">
          {!result ? (
            <Card className="flex min-h-[340px] flex-col justify-center space-y-2 text-center">
              <Info className="mx-auto h-6 w-6 text-ink-muted" strokeWidth={1.5} />
              <h2 className="text-[18px] font-medium text-ink-primary">
                Transparent INR benchmark comparison
              </h2>
              <p className="mx-auto max-w-md text-[14px] text-ink-secondary">
                Select your phone and component on the left to inspect recorded component prices,
                service labour rates, and technician verification questions.
              </p>
            </Card>
          ) : (
            <Card className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[20px] font-medium text-ink-primary">Quote comparison</h2>
                <Badge variant={result.assessment === "WITHIN_RECORDED_RANGE" ? "emerald" : "amber"}>
                  {result.assessment.replace(/_/g, " ")}
                </Badge>
              </div>

              <div className="grid gap-4 rounded-lg border border-[var(--p-hairline)] bg-stone-raised p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[12px] text-ink-muted">Your quote</p>
                  <p className="tabular font-mono text-[22px] font-medium text-ink-primary">
                    {formatInr(result.quotedTotalInr)}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-ink-muted">Recorded total range</p>
                  <p className="tabular font-mono text-[22px] font-medium text-ink-primary">
                    {result.marketRangeInr
                      ? result.marketRangeInr.min === result.marketRangeInr.max
                        ? formatInr(result.marketRangeInr.min)
                        : `${formatInr(result.marketRangeInr.min)}–${formatInr(result.marketRangeInr.max)}`
                      : "Unavailable"}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-ink-muted">Recorded labour range</p>
                  <p className="tabular font-mono text-[22px] font-medium text-ink-primary">
                    {result.labourRangeInr
                      ? result.labourRangeInr.min === result.labourRangeInr.max
                        ? formatInr(result.labourRangeInr.min)
                        : `${formatInr(result.labourRangeInr.min)}–${formatInr(result.labourRangeInr.max)}`
                      : "Unavailable"}
                  </p>
                </div>
              </div>

              <p className="text-[14px] leading-[1.6] text-ink-secondary">{result.message}</p>

              {result.records.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[13px] font-medium text-ink-primary">
                    Matched reference records ({result.records.length})
                  </h3>
                  <div className="divide-y divide-[var(--p-hairline)] rounded-lg border border-[var(--p-hairline)]">
                    {result.records.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
                      >
                        <div>
                          <p className="font-medium text-ink-primary">
                            {rec.supplierName || rec.source} ({rec.condition})
                          </p>
                          <p className="text-[12px] text-ink-muted">
                            {rec.location} · {rec.warrantyText || "Standard terms"}
                          </p>
                        </div>
                        <div className="tabular text-right font-mono">
                          <p className="font-medium text-ink-primary">
                            {formatInr(rec.totalCostInr)}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            Part {formatInr(rec.componentCostInr)} + Labour {formatInr(rec.labourCostInr)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="flex items-center gap-1.5 text-[14px] font-medium text-ink-primary">
                  <HelpCircle className="h-4 w-4 text-accent" strokeWidth={1.5} />
                  Questions to ask the technician
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] text-ink-secondary">
                  {result.questionsForTechnician.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
