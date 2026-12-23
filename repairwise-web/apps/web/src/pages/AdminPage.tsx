import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";

interface AdminOverview {
  brands: number;
  devices: number;
  symptoms: number;
  guides: number;
  parts: number;
  repairPrices: number;
  pendingReviews: number;
}

export function AdminPage() {
  const { user, token } = useAuth();
  const [tab, setTab] = useState<"brands" | "suppliers" | "parts">("brands");
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  const [brandName, setBrandName] = useState("");
  const [brandSlug, setBrandSlug] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierLocation, setSupplierLocation] = useState("");
  const [partName, setPartName] = useState("");
  const [partNumber, setPartNumber] = useState("");
  const [partCategory, setPartCategory] = useState("BATTERY");

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || user?.role !== "ADMIN") return;
    apiFetch<{ overview: AdminOverview }>("/admin/overview", { token })
      .then((res) => setOverview(res.overview))
      .catch((err: Error) => setError(err.message));
  }, [token, user]);

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-[640px] px-6 py-16 text-center">
        <Card className="space-y-3 py-10">
          <ShieldCheck className="mx-auto h-8 w-8 text-ink-muted" strokeWidth={1.5} />
          <h1 className="text-[22px] font-medium text-ink-primary">
            Administrator access required
          </h1>
          <p className="text-[14px] text-ink-secondary">
            This dashboard is restricted to accounts with the <code className="font-mono">ADMIN</code> role.
          </p>
        </Card>
      </div>
    );
  }

  async function handleAddBrand(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch("/admin/brands", {
        method: "POST",
        token,
        body: JSON.stringify({ name: brandName, slug: brandSlug, isPopular: false }),
      });
      setStatusMsg(`Brand "${brandName}" created.`);
      setBrandName("");
      setBrandSlug("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create brand");
    }
  }

  async function handleAddSupplier(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch("/admin/suppliers", {
        method: "POST",
        token,
        body: JSON.stringify({ name: supplierName, location: supplierLocation || undefined }),
      });
      setStatusMsg(`Supplier "${supplierName}" created.`);
      setSupplierName("");
      setSupplierLocation("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create supplier");
    }
  }

  async function handleAddPart(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch("/admin/parts", {
        method: "POST",
        token,
        body: JSON.stringify({
          name: partName,
          partNumber: partNumber || undefined,
          category: partCategory,
          condition: "AFTERMARKET",
          verificationStatus: "DRAFT",
        }),
      });
      setStatusMsg(`Spare part "${partName}" created as DRAFT for review.`);
      setPartName("");
      setPartNumber("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create part");
    }
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-6 py-12 lg:px-8">
      <div className="border-b border-[var(--p-hairline)] pb-6">
        <h1 className="text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
          Admin CMS
        </h1>
        <p className="mt-1 text-[16px] text-ink-secondary">
          Manage manufacturers, models, suppliers, spare parts, INR prices, and verification queues.
        </p>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {Object.entries(overview).map(([key, val]) => (
            <Card key={key} className="space-y-1 p-4">
              <p className="text-[12px] font-medium text-ink-muted">{key}</p>
              <p className="tabular font-mono text-[26px] font-medium text-ink-primary">{val}</p>
            </Card>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        {(["brands", "suppliers", "parts"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-[13px] font-medium capitalize transition-colors ${
              tab === t
                ? "bg-accent text-accent-ink"
                : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <p className="text-[14px] text-[var(--p-danger)]">{error}</p>}
      {statusMsg && <p className="text-[14px] text-[var(--p-positive)]">{statusMsg}</p>}

      {tab === "brands" && (
        <Card className="max-w-lg space-y-4">
          <h2 className="text-[18px] font-medium text-ink-primary">Add manufacturer brand</h2>
          <form onSubmit={handleAddBrand} className="space-y-3">
            <input
              required
              placeholder="Brand name (Google)"
              value={brandName}
              onChange={(e) => {
                setBrandName(e.target.value);
                setBrandSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
              }}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            />
            <input
              required
              placeholder="Slug (google)"
              value={brandSlug}
              onChange={(e) => setBrandSlug(e.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 font-mono text-[14px] text-ink-primary"
            />
            <Button type="submit">Create brand</Button>
          </form>
        </Card>
      )}

      {tab === "suppliers" && (
        <Card className="max-w-lg space-y-4">
          <h2 className="text-[18px] font-medium text-ink-primary">Add verified supplier</h2>
          <form onSubmit={handleAddSupplier} className="space-y-3">
            <input
              required
              placeholder="Supplier name"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            />
            <input
              placeholder="Location"
              value={supplierLocation}
              onChange={(e) => setSupplierLocation(e.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            />
            <Button type="submit">Create supplier</Button>
          </form>
        </Card>
      )}

      {tab === "parts" && (
        <Card className="max-w-lg space-y-4">
          <h2 className="text-[18px] font-medium text-ink-primary">Add spare part (draft)</h2>
          <form onSubmit={handleAddPart} className="space-y-3">
            <input
              required
              placeholder="Component name"
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            />
            <input
              placeholder="Part number"
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 font-mono text-[14px] text-ink-primary"
            />
            <select
              value={partCategory}
              onChange={(e) => setPartCategory(e.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            >
              <option value="BATTERY">BATTERY</option>
              <option value="DISPLAY">DISPLAY</option>
              <option value="CHARGING_PORT">CHARGING_PORT</option>
              <option value="SPEAKER">SPEAKER</option>
              <option value="MICROPHONE">MICROPHONE</option>
              <option value="CAMERA">CAMERA</option>
              <option value="FLEX_CABLE">FLEX_CABLE</option>
              <option value="MOTHERBOARD">MOTHERBOARD</option>
            </select>
            <Button type="submit">Save draft part</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
