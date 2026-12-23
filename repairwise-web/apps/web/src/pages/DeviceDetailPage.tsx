import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, CheckCircle2, ExternalLink, Wrench } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import {
  DeviceComponentItem,
  DeviceImageItem,
  HardwareExplorer,
} from "../components/devices/HardwareExplorer";

interface DeviceDetail {
  id: string;
  name: string;
  slug: string;
  modelNumber: string;
  releaseYear: number;
  operatingSystem: string;
  chipset?: string | null;
  repairabilityNotes?: string | null;
  sourceUrl?: string | null;
  brand: { name: string; slug: string };
  variants: Array<{
    id: string;
    variantName: string;
    exactModelCode: string;
    ramGb?: number | null;
    storageGb?: number | null;
    batteryCapacityMah?: number | null;
  }>;
  specifications: Array<{
    id: string;
    group: string;
    key: string;
    value: string;
    unit?: string | null;
  }>;
  components: DeviceComponentItem[];
  images: DeviceImageItem[];
  repairGuides: Array<{
    id: string;
    slug: string;
    title: string;
    difficulty: string;
    estimatedMinutes?: number | null;
  }>;
}

export function DeviceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, token } = useAuth();
  const [device, setDevice] = useState<DeviceDetail | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<{ device: DeviceDetail }>(`/devices/${slug}`)
      .then((res) => {
        setDevice(res.device);
        setSelectedVariantId(res.device.variants[0]?.id ?? "");
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleSaveDevice() {
    if (!device || !token) return;
    try {
      await apiFetch("/users/saved-devices", {
        method: "POST",
        token,
        body: JSON.stringify({ deviceModelId: device.id }),
      });
      setSavedNotice("Saved to My Devices.");
    } catch (err) {
      setSavedNotice(err instanceof Error ? err.message : "Could not save device.");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-6 py-12 lg:px-8">
        <Card className="h-64 bg-stone-surface/60" />
      </div>
    );
  }

  if (error || !device) {
    return (
      <div className="mx-auto max-w-[960px] px-6 py-12">
        <Card className="space-y-3">
          <p className="text-[14px] text-[var(--p-danger)]">{error || "Device not found."}</p>
          <Link to="/devices" className="text-[14px] font-medium text-accent hover:underline">
            Back to Device Explorer
          </Link>
        </Card>
      </div>
    );
  }

  const activeVariant = device.variants.find((v) => v.id === selectedVariantId);
  const exteriorImage = device.images.find((img) => img.imageType === "exterior");
  const hasVerified3d = device.images.some(
    (img) => img.imageType === "verified_3d" && img.isVerified,
  );

  return (
    <div className="mx-auto max-w-[1280px] space-y-10 px-6 py-12 lg:px-8">
      <div className="space-y-4 border-b border-[var(--p-hairline)] pb-6">
        <Link
          to="/devices"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> Back to devices
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {exteriorImage && (
              <div className="hidden h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--p-hairline)] bg-white p-1.5 sm:block">
                <img
                  src={exteriorImage.url}
                  alt={exteriorImage.altText}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div>
              <Badge variant="brand">{device.brand.name}</Badge>
              <h1 className="mt-2 text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
                {device.name}
              </h1>
              <p className="mt-1 font-mono text-[13px] text-ink-muted">
                Model {device.modelNumber} · {device.releaseYear} · {device.operatingSystem}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user && (
              <Button variant="outline" size="sm" onClick={handleSaveDevice}>
                <Bookmark className="h-4 w-4" strokeWidth={1.5} /> Save device
              </Button>
            )}
            <Link
              to={`/diagnose?device=${device.slug}`}
              className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover"
            >
              Diagnose this device
            </Link>
          </div>
        </div>

        {savedNotice && (
          <p className="flex items-center gap-1.5 text-[13px] text-[var(--p-positive)]">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} /> {savedNotice}
          </p>
        )}
      </div>

      <Card className="space-y-3">
        <h2 className="text-[14px] font-medium text-ink-primary">Select exact variant</h2>
        <div className="flex flex-wrap gap-2.5">
          {device.variants.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelectedVariantId(v.id)}
              className={`cursor-pointer rounded-lg border px-3.5 py-2 text-left text-[13px] transition-colors ${
                v.id === selectedVariantId
                  ? "border-accent bg-stone-raised text-ink-primary"
                  : "border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <p className="font-medium">{v.variantName}</p>
              <p className="font-mono text-[12px] text-ink-muted">{v.exactModelCode}</p>
            </button>
          ))}
        </div>
        {activeVariant && (
          <p className="tabular font-mono text-[12px] text-ink-muted">
            Selected: {activeVariant.exactModelCode}
            {activeVariant.ramGb ? ` · ${activeVariant.ramGb} GB RAM` : ""}
            {activeVariant.storageGb ? ` · ${activeVariant.storageGb} GB` : ""}
            {activeVariant.batteryCapacityMah ? ` · ${activeVariant.batteryCapacityMah} mAh` : ""}
          </p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-7">
          <h2 className="text-[18px] font-medium text-ink-primary">Verified specifications</h2>
          <dl className="divide-y divide-[var(--p-hairline)] text-[14px]">
            {device.specifications.map((s) => (
              <div key={s.id} className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">
                  {s.group} · {s.key}
                </dt>
                <dd className="tabular text-right font-medium text-ink-primary">
                  {s.value} {s.unit || ""}
                </dd>
              </div>
            ))}
          </dl>
          {device.sourceUrl && (
            <a
              href={device.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent hover:underline"
            >
              Official manufacturer source <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </a>
          )}
        </Card>

        <Card className="space-y-4 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-[18px] font-medium text-ink-primary">
            <Wrench className="h-4 w-4 text-ink-muted" strokeWidth={1.5} /> Repairability &amp; guides
          </h2>
          <p className="text-[14px] leading-[1.6] text-ink-secondary">
            {device.repairabilityNotes || "No repairability notes recorded yet."}
          </p>
          <div className="border-t border-[var(--p-hairline)] pt-4">
            <p className="text-[13px] font-medium text-ink-primary">Related repair guides</p>
            {device.repairGuides.length === 0 ? (
              <p className="mt-1.5 text-[13px] text-ink-muted">
                No device-specific teardown published yet.{" "}
                <Link to="/guides" className="text-accent hover:underline">
                  View general safety guides
                </Link>
              </p>
            ) : (
              <ul className="mt-2 space-y-2 text-[14px]">
                {device.repairGuides.map((g) => (
                  <li key={g.id}>
                    <Link to={`/guides/${g.slug}`} className="text-accent hover:underline">
                      {g.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <HardwareExplorer
        deviceName={`${device.brand.name} ${device.name}`}
        hasVerified3dModel={hasVerified3d}
        images={device.images}
        components={device.components}
      />
    </div>
  );
}
