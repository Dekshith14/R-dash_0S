import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PackageSearch, Search } from "lucide-react";
import { apiFetch } from "../lib/api";
import { formatDeviceTitle, formatInr } from "../lib/utils";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";

const PART_CATEGORIES = [
  { label: "All categories", value: "" },
  { label: "Batteries", value: "BATTERY" },
  { label: "Displays", value: "DISPLAY" },
  { label: "Charging ports", value: "CHARGING_PORT" },
  { label: "Speakers", value: "SPEAKER" },
  { label: "Microphones", value: "MICROPHONE" },
  { label: "Cameras", value: "CAMERA" },
  { label: "Flex cables", value: "FLEX_CABLE" },
  { label: "Motherboards", value: "MOTHERBOARD" },
];

interface CompatibilityMatch {
  sparePartId: string;
  partName: string;
  partNumber: string | null;
  condition: string;
  matchType: "EXACT_MODEL_VERIFIED" | "MODEL_MATCH_UNVERIFIED";
  reason: string;
  prices: Array<{ supplierName: string; priceInr: number; availability: string }>;
}

interface SparePartItem {
  id: string;
  name: string;
  category: string;
  partNumber?: string | null;
  manufacturer?: string | null;
  description?: string | null;
  condition: string;
  compatibilities: Array<{
    exactModelRef?: string | null;
    isVerified: boolean;
    deviceModel: { name: string; modelNumber: string; brand: { name: string } };
  }>;
  prices: Array<{
    id: string;
    priceInr: string | number;
    availability: string;
    warrantyText?: string | null;
    supplier: { name: string };
  }>;
}

export function PartsPage() {
  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [modelNumber, setModelNumber] = useState(searchParams.get("modelNumber") || "");
  const [parts, setParts] = useState<SparePartItem[]>([]);
  const [matches, setMatches] = useState<CompatibilityMatch[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (q.trim()) params.set("q", q.trim());
    if (modelNumber.trim()) params.set("modelNumber", modelNumber.trim());

    apiFetch<{ parts: SparePartItem[]; compatibilityMatches?: CompatibilityMatch[] }>(
      `/parts?${params.toString()}`,
    )
      .then((res) => {
        if (!cancelled) {
          setParts(res.parts);
          setMatches(res.compatibilityMatches ?? null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, q, modelNumber]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-6 py-12 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-[var(--p-hairline)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
            Spare Parts Directory
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Verified OEM part numbers, compatible model codes, and supplier pricing in INR.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="search"
            value={modelNumber}
            onChange={(e) => setModelNumber(e.target.value)}
            placeholder="Exact model code (SM-S911B)"
            className="h-11 rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 font-mono text-[13px] text-ink-primary placeholder:text-ink-muted"
          />
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search part or code"
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised pl-9 pr-3 text-[14px] text-ink-primary placeholder:text-ink-muted"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PART_CATEGORIES.map((c) => (
          <button
            key={c.value || "all"}
            type="button"
            onClick={() => setCategory(c.value)}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              category === c.value
                ? "bg-accent text-accent-ink"
                : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {matches && (
        <Card className="space-y-3">
          <h2 className="text-[16px] font-medium text-ink-primary">
            Compatibility check for <span className="font-mono">{modelNumber}</span>
          </h2>
          {matches.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">
              No verified spare parts matched model code {modelNumber}.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {matches.map((m) => (
                <div
                  key={m.sparePartId}
                  className="rounded-lg border border-[var(--p-hairline)] bg-stone-raised p-4 text-[14px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-primary">{m.partName}</span>
                    <Badge variant={m.matchType === "EXACT_MODEL_VERIFIED" ? "emerald" : "amber"}>
                      {m.matchType}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[13px] text-ink-secondary">{m.reason}</p>
                  {m.prices.map((pr) => (
                    <p key={pr.supplierName} className="tabular mt-2 font-mono text-[13px] text-ink-primary">
                      {pr.supplierName}: {formatInr(pr.priceInr)} · {pr.availability}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {error && (
        <Card className="text-[14px] text-[var(--p-warning)]">
          Unable to load spare parts ({error}).
        </Card>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-40 bg-stone-surface/60" />
          ))}
        </div>
      ) : parts.length === 0 && !error ? (
        <Card className="space-y-2 py-12 text-center">
          <PackageSearch className="mx-auto h-8 w-8 text-ink-muted" strokeWidth={1.5} />
          <h2 className="text-[18px] font-medium text-ink-primary">No matching spare parts</h2>
          <p className="text-[14px] text-ink-secondary">
            Try another category or model number.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {parts.map((p) => (
            <Card key={p.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge>{p.category}</Badge>
                  <Badge variant="brand">{p.condition}</Badge>
                </div>
                <h2 className="text-[17px] font-medium text-ink-primary">{p.name}</h2>
                {p.partNumber && (
                  <p className="font-mono text-[12px] text-ink-muted">Part # {p.partNumber}</p>
                )}
                {p.description && (
                  <p className="text-[13px] leading-[1.5] text-ink-secondary">{p.description}</p>
                )}
              </div>

              <div className="space-y-1.5 border-t border-[var(--p-hairline)] pt-3 text-[13px]">
                {p.compatibilities.map((c, i) => (
                  <p key={i} className="font-mono text-[12px] text-ink-muted">
                    Fits {formatDeviceTitle(c.deviceModel.brand.name, c.deviceModel.name)} ({c.exactModelRef || c.deviceModel.modelNumber})
                  </p>
                ))}
                {p.prices.map((pr) => (
                  <div key={pr.id} className="flex items-center justify-between pt-1">
                    <span className="text-ink-secondary">{pr.supplier.name}</span>
                    <span className="tabular font-mono font-medium text-ink-primary">
                      {formatInr(Number(pr.priceInr))}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
