import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AlertCircle, Box, Camera, CheckCircle2, Cpu, Info, ShieldAlert } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { useMode } from "../../context/ModeContext";

export interface DeviceComponentItem {
  id: string;
  locationDescription?: string | null;
  isLocationVerified: boolean;
  replacementNotes?: string | null;
  knownIssues?: string | null;
  component: {
    id: string;
    name: string;
    slug: string;
    category: string;
    purpose: string;
    howItWorks: string;
    commonSymptoms?: string | null;
    diagnosticOverview?: string | null;
    safetyNotes?: string | null;
  };
}

export interface DeviceImageItem {
  id: string;
  url: string;
  altText: string;
  imageType: string;
  isVerified: boolean;
  attribution?: string | null;
}

const HOTSPOT_COORDS: Record<string, { x: number; y: number; short: string }> = {
  camera: { x: 38, y: 26, short: "Camera" },
  sensors: { x: 56, y: 18, short: "Sensors" },
  processor: { x: 64, y: 38, short: "SoC" },
  motherboard: { x: 62, y: 46, short: "Logic Board" },
  "charging-ic": { x: 57, y: 53, short: "PMIC" },
  battery: { x: 41, y: 54, short: "Battery" },
  display: { x: 29, y: 66, short: "Display" },
  antenna: { x: 68, y: 68, short: "Antenna" },
  microphone: { x: 39, y: 80, short: "Mic" },
  "charging-port": { x: 49, y: 83, short: "USB-C" },
  speaker: { x: 61, y: 80, short: "Speaker" },
};

export function HardwareExplorer({
  deviceName,
  hasVerified3dModel,
  images,
  components,
}: {
  deviceName: string;
  hasVerified3dModel: boolean;
  images: DeviceImageItem[];
  components: DeviceComponentItem[];
}) {
  const { mode } = useMode();
  const [selectedSlug, setSelectedSlug] = useState<string>(
    components[0]?.component.slug ?? "battery",
  );
  const teardownImage = images.find((img) => img.imageType === "teardown");
  const [viewMode, setViewMode] = useState<"anatomy" | "teardown" | "3d">(
    hasVerified3dModel ? "3d" : "anatomy",
  );
  const mountRef = useRef<HTMLDivElement | null>(null);

  const selected = components.find((c) => c.component.slug === selectedSlug) ?? components[0];

  useEffect(() => {
    setViewMode(hasVerified3dModel ? "3d" : "anatomy");
  }, [hasVerified3dModel, teardownImage]);

  useEffect(() => {
    if (viewMode !== "3d" || !hasVerified3dModel) return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 340;
    const height = 340;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(2.4, 1.2, 4.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(3, 5, 4);
    scene.add(ambient, dir);

    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 3.2, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x2456d6, wireframe: true }),
    );
    group.add(mesh);
    scene.add(group);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      group.rotation.y += 0.004;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      renderer.dispose();
    };
  }, [viewMode, hasVerified3dModel]);

  if (components.length === 0) {
    return (
      <Card className="text-[14px] text-ink-secondary">
        No hardware subsystem mappings have been attached to {deviceName} yet.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-ink-muted" strokeWidth={1.5} />
          <h2 className="text-[22px] font-medium text-ink-primary">
            Interactive Hardware Explorer
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("anatomy")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
              viewMode === "anatomy"
                ? "bg-accent text-accent-ink"
                : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Box className="h-3.5 w-3.5" strokeWidth={1.5} /> Interactive internal anatomy
          </button>
          {teardownImage && (
            <button
              type="button"
              onClick={() => setViewMode("teardown")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                viewMode === "teardown"
                  ? "bg-accent text-accent-ink"
                  : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.5} /> Real teardown photo
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {components.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedSlug(item.component.slug)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
              selected?.component.slug === item.component.slug
                ? "bg-accent text-accent-ink"
                : "border border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {item.component.name}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="flex flex-col items-center justify-between space-y-3 p-4 lg:col-span-5">
          {viewMode === "3d" && hasVerified3dModel ? (
            <div ref={mountRef} className="w-full" />
          ) : viewMode === "teardown" && teardownImage ? (
            <div className="w-full space-y-2.5">
              <div className="overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-white">
                <img
                  src={teardownImage.url}
                  alt={teardownImage.altText}
                  className="aspect-[4/3] w-full object-contain p-1"
                />
              </div>
              <p className="text-center font-mono text-[12px] text-ink-muted">
                {teardownImage.attribution || "Verified device teardown photo"}
              </p>
            </div>
          ) : (
            <div className="w-full space-y-2.5">
              <div className="relative overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-[#ecebe8]">
                <img
                  src="/images/internal-anatomy-reference.jpg"
                  alt="Internal smartphone hardware anatomy reference"
                  className="w-full object-contain"
                />
                {components.map((item) => {
                  const pos = HOTSPOT_COORDS[item.component.slug];
                  if (!pos) return null;
                  const active = selected?.component.slug === item.component.slug;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedSlug(item.component.slug)}
                      aria-label={`Inspect ${item.component.name}`}
                      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border transition-transform ${
                        active
                          ? "z-10 scale-110 border-white bg-accent px-2 py-0.5 font-mono text-[11px] font-medium text-white shadow-md"
                          : "h-4 w-4 border-white/90 bg-ink-primary/80 hover:scale-125"
                      }`}
                    >
                      {active ? pos.short : ""}
                    </button>
                  );
                })}
              </div>
              <p className="text-center font-mono text-[12px] text-ink-muted">
                Reference internal smartphone anatomy — click any pin to inspect subsystem details.
              </p>
            </div>
          )}
        </Card>

        {selected && (
          <Card className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[12px] text-ink-muted">
                  {selected.component.category}
                </p>
                <h3 className="text-[20px] font-medium text-ink-primary">
                  {selected.component.name}
                </h3>
              </div>
              <Badge variant={selected.isLocationVerified ? "emerald" : "neutral"}>
                {selected.isLocationVerified ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Location verified
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Location unverified
                  </>
                )}
              </Badge>
            </div>

            <div className="grid gap-4 text-[14px] sm:grid-cols-2">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">Purpose</p>
                <p className="mt-1 text-ink-secondary">{selected.component.purpose}</p>
              </div>
              <div>
                <p className="text-[12px] font-medium text-ink-muted">
                  {mode === "diy" ? "Technical operation" : "How it works"}
                </p>
                <p className="mt-1 text-ink-secondary">{selected.component.howItWorks}</p>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--p-hairline)] bg-stone-raised p-3.5 text-[13px]">
              <p className="font-medium text-ink-primary">
                <Info className="mr-1.5 inline h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                Location status
              </p>
              <p className="mt-1 text-ink-secondary">
                {selected.locationDescription ||
                  "Exact teardown location has not yet been verified for this device."}
              </p>
            </div>

            {selected.component.commonSymptoms && (
              <div className="text-[14px]">
                <p className="text-[12px] font-medium text-ink-muted">Common failure symptoms</p>
                <p className="mt-1 text-ink-secondary">{selected.component.commonSymptoms}</p>
              </div>
            )}

            {selected.component.diagnosticOverview && (
              <div className="text-[14px]">
                <p className="text-[12px] font-medium text-ink-muted">Diagnostic procedure</p>
                <p className="mt-1 text-ink-secondary">{selected.component.diagnosticOverview}</p>
              </div>
            )}

            {selected.component.safetyNotes && (
              <div className="rounded-lg border border-amber-700/25 bg-amber-500/10 p-3.5 text-[13px] text-ink-primary">
                <ShieldAlert
                  className="mr-1.5 inline h-4 w-4 text-[var(--p-warning)]"
                  strokeWidth={1.5}
                />
                {selected.component.safetyNotes}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
