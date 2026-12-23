import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Search, Smartphone } from "lucide-react";
import { apiFetch, BrandSummary } from "../lib/api";
import { formatDeviceTitle } from "../lib/utils";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";

interface DeviceListItem {
  id: string;
  name: string;
  slug: string;
  modelNumber: string;
  releaseYear: number;
  operatingSystem: string;
  chipset?: string | null;
  brand: { name: string; slug: string };
  variants: Array<{ id: string; variantName: string; exactModelCode: string }>;
  images?: Array<{ url: string; altText: string }>;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function DevicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeBrand = searchParams.get("brand") || "";
  const activeYear = searchParams.get("year") || "";
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [page, setPage] = useState(1);
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [totalCatalog, setTotalCatalog] = useState<number | null>(null);
  const [devices, setDevices] = useState<DeviceListItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ brands: BrandSummary[]; totalDevices?: number }>("/devices/brands")
      .then((res) => {
        setBrands(res.brands);
        if (typeof res.totalDevices === "number") setTotalCatalog(res.totalDevices);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setPage(1);
  }, [activeBrand, activeYear, query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (activeBrand) params.set("brand", activeBrand);
    if (activeYear) params.set("year", activeYear);
    if (query.trim()) params.set("q", query.trim());
    params.set("page", String(page));
    params.set("limit", "24");

    apiFetch<{ devices: DeviceListItem[]; pagination: PaginationInfo }>(
      `/devices?${params.toString()}`,
    )
      .then((res) => {
        if (!cancelled) {
          setDevices(res.devices);
          setPagination(res.pagination);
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
  }, [activeBrand, activeYear, query, page]);

  function selectBrand(slug: string) {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set("brand", slug);
    else next.delete("brand");
    setSearchParams(next);
  }

  function selectYear(yr: string) {
    const next = new URLSearchParams(searchParams);
    if (yr) next.set("year", yr);
    else next.delete("year");
    setSearchParams(next);
  }

  const popularBrands = brands.filter((b) => b.isPopular);
  const otherBrands = brands.filter((b) => !b.isPopular);

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-6 py-12 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-[var(--p-hairline)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
            Device Explorer
          </h1>
          <p className="tabular mt-1 text-[16px] text-ink-secondary">
            {totalCatalog
              ? `${totalCatalog.toLocaleString()} smartphones across ${brands.length} brands, including official OEM model codes.`
              : "Browse verified models, exact regional model codes, and internal component architectures."}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <select
            value={activeYear}
            onChange={(e) => selectYear(e.target.value)}
            aria-label="Filter by release year"
            className="h-11 rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[13px] text-ink-primary"
          >
            <option value="">All years</option>
            {[2026, 2025, 2024, 2023, 2022, 2021, 2020].map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search model or code (SM-S911B, Pixel 8)"
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised pl-9 pr-3 text-[14px] text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => selectBrand("")}
          className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            !activeBrand
              ? "bg-accent text-accent-ink"
              : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
          }`}
        >
          All brands
        </button>
        {popularBrands.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => selectBrand(b.slug)}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              activeBrand === b.slug
                ? "bg-accent text-accent-ink"
                : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {b.name}
            {b._count?.devices ? (
              <span className="tabular ml-1.5 font-mono text-[11px] opacity-70">
                {b._count.devices}
              </span>
            ) : null}
          </button>
        ))}

        {otherBrands.length > 0 && (
          <select
            value={otherBrands.some((b) => b.slug === activeBrand) ? activeBrand : ""}
            onChange={(e) => selectBrand(e.target.value)}
            aria-label="More smartphone manufacturers"
            className="h-8 rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-2.5 text-[13px] text-ink-secondary"
          >
            <option value="">More brands ({otherBrands.length})</option>
            {otherBrands.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name} ({b._count?.devices ?? 0})
              </option>
            ))}
          </select>
        )}
      </div>

      {pagination && (
        <div className="flex items-center justify-between text-[13px] text-ink-muted">
          <span className="tabular font-mono">
            Showing {devices.length} of {pagination.total.toLocaleString()} matching models
          </span>
          {pagination.totalPages > 1 && (
            <span className="tabular font-mono">
              Page {pagination.page} / {pagination.totalPages}
            </span>
          )}
        </div>
      )}

      {error && (
        <Card className="text-[14px] text-[var(--p-warning)]">
          Unable to load devices from the backend API ({error}).
        </Card>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="h-44 bg-stone-surface/60" />
          ))}
        </div>
      ) : devices.length === 0 && !error ? (
        <Card className="space-y-2 py-12 text-center">
          <Smartphone className="mx-auto h-8 w-8 text-ink-muted" strokeWidth={1.5} />
          <h2 className="text-[18px] font-medium text-ink-primary">No matching devices</h2>
          <p className="text-[14px] text-ink-secondary">
            Adjust your manufacturer filter, release year, or model code search.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((device) => (
            <Card key={device.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {device.images?.[0] && (
                      <img
                        src={device.images[0].url}
                        alt={device.images[0].altText}
                        loading="lazy"
                        className="h-12 w-12 shrink-0 rounded-lg border border-[var(--p-hairline)] bg-white object-contain p-0.5"
                      />
                    )}
                    <div>
                      <p className="font-mono text-[12px] text-ink-muted">{device.brand.name}</p>
                      <h2 className="text-[18px] font-medium text-ink-primary">
                        {formatDeviceTitle(device.brand.name, device.name)}
                      </h2>
                    </div>
                  </div>
                  <span className="tabular font-mono text-[12px] text-ink-muted">
                    {device.releaseYear}
                  </span>
                </div>
                <div className="space-y-1 text-[13px] text-ink-secondary">
                  <p className="font-mono">Model {device.modelNumber}</p>
                  <p>{device.operatingSystem}</p>
                  {device.chipset && <p className="text-ink-muted">{device.chipset}</p>}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--p-hairline)] pt-3 text-[13px]">
                <span className="tabular font-mono text-ink-muted">
                  {device.variants.length} variant{device.variants.length === 1 ? "" : "s"}
                </span>
                <Link
                  to={`/devices/${device.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  Inspect hardware <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} /> Previous
          </Button>
          <span className="tabular font-mono text-[13px] text-ink-muted">
            {page} / {pagination.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </div>
      )}
    </div>
  );
}
