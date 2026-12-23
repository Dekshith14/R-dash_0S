import { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";
import { apiFetch, HealthStatus } from "../lib/api";
import { Badge } from "../components/ui/Badge";
import {
  LiveCheckMeasurement,
  LiveHardwareChecks,
} from "../components/diagnostics/LiveHardwareChecks";

const CAPABILITY_BOUNDARIES = [
  {
    subsystem: "Display & touchscreen",
    browserCheck: "Solid R/G/B/W/B pixel inspection, 24-zone touch matrix, multi-touch count",
    androidApp: "Full-screen immersive luminance & touch pressure logs",
    limitation: "OLED panel micro-burn-in requires visual confirmation",
  },
  {
    subsystem: "Speakers & microphone",
    browserCheck: "Stereo L/R 380–840Hz tone sweep, 3s live mic capture, RMS peak & playback",
    androidApp: "Direct handset earpiece vs bottom loudspeaker hardware audio routing",
    limitation: "Requires Microphone runtime permission; cannot inspect internal coil impedance",
  },
  {
    subsystem: "Cameras & flash",
    browserCheck: "Rear & front live viewfinder feed + resolution verification",
    androidApp: "Per-lens Camera2 metadata & LED flash strobe test",
    limitation: "OIS optical wobble requires holding phone steady during recording",
  },
  {
    subsystem: "Power & thermal",
    browserCheck: "Web Battery charging % (Chromium) & thermal frame-pacing FPS probe",
    androidApp: "Real cell temp (°C), mV voltage, instantaneous µA current & charging state",
    limitation: "Browser sandboxes block °C / mV / µA; Android OEMs may restrict cycle count",
  },
  {
    subsystem: "Motherboard & charging IC",
    browserCheck: "Never claimed — flags symptoms that warrant physical test",
    androidApp: "Never claimed — cross-references software load & voltage behavior only",
    limitation: "Conclusive PMIC or PCB rail faults always require bench multimeter inspection",
  },
];

export function DiagnosticCentrePage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthErr, setHealthErr] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<LiveCheckMeasurement[]>([]);

  useEffect(() => {
    apiFetch<HealthStatus>("/health")
      .then(setHealth)
      .catch((err: Error) => setHealthErr(err.message));
  }, []);

  function recordMeasurement(item: LiveCheckMeasurement) {
    setMeasurements((prev) => {
      const idx = prev.findIndex((m) => m.metricKey === item.metricKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = item;
        return next;
      }
      return [...prev, item];
    });
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-10 px-6 py-12 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--p-hairline)] pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
            Hardware Diagnostic Lab
          </h1>
          <p className="text-[16px] text-ink-secondary">
            Interactive live smartphone checks in your browser alongside RepairWise Android (abCheck Apache 2.0) telemetry boundaries.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-md border border-[var(--p-hairline)] bg-stone-card px-3.5 py-2 font-mono text-[13px] text-ink-primary">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              health?.database === "connected"
                ? "bg-[var(--p-positive)]"
                : health
                  ? "bg-[var(--p-warning)]"
                  : "bg-[var(--p-danger)]"
            }`}
          />
          {health ? (
            <span>
              API {health.status} · PostgreSQL {health.database}
            </span>
          ) : (
            <span>{healthErr || "Checking backend connection..."}</span>
          )}
        </div>
      </div>

      {/* Interactive Live Hardware Bench */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <LiveHardwareChecks
            measurements={measurements}
            onRecordMeasurement={recordMeasurement}
            showAllByDefault={true}
          />
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="space-y-3 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-medium text-ink-primary">Session readings</h2>
              <span className="tabular font-mono text-[12px] text-ink-muted">
                {measurements.length} recorded
              </span>
            </div>

            {measurements.length === 0 ? (
              <p className="text-[13px] text-ink-secondary">
                Run any probe on the left (System/Frame-Pacing, Touch Matrix, Screen Uniformity, Speaker, Microphone, or Camera) to capture real readings.
              </p>
            ) : (
              <div className="divide-y divide-[var(--p-hairline)] border-t border-[var(--p-hairline)]">
                {measurements.map((m) => (
                  <div key={m.metricKey} className="space-y-1 py-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-primary">{m.label}</span>
                      <Badge
                        variant={
                          m.status === "PASSED"
                            ? "emerald"
                            : m.status === "FAILED"
                              ? "danger"
                              : m.status === "ATTENTION_REQUIRED"
                                ? "amber"
                                : "neutral"
                        }
                      >
                        {m.status}
                      </Badge>
                    </div>
                    <p className="font-mono text-ink-secondary">
                      {m.measuredValue || m.limitations || "Unavailable"}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <Link
              to="/diagnose"
              className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover"
            >
              Diagnose problem with guided triage
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-5">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink-primary">
              <Smartphone className="h-4 w-4 text-accent" strokeWidth={1.5} />
              <span>RepairWise Android (abCheck Base)</span>
            </div>
            <p className="text-[13px] leading-[1.55] text-ink-secondary">
              Need thermal curves, charging current (µA), or cell voltage (mV)? Run the non-root RepairWise Android app and sync results only when you explicitly consent.
            </p>
          </div>
        </div>
      </div>

      {/* Honest Capability Boundaries Matrix */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-accent" strokeWidth={1.5} />
          <h2 className="text-[20px] font-medium text-ink-primary">
            Measurement honesty: Browser vs Android App vs Physical Bench
          </h2>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[var(--p-hairline)] bg-stone-card">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[var(--p-hairline)] text-[12px] text-ink-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Subsystem</th>
                <th className="px-4 py-3 font-medium">Direct in browser</th>
                <th className="px-4 py-3 font-medium">RepairWise Android APK</th>
                <th className="px-5 py-3 font-medium">Known boundary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--p-hairline)]">
              {CAPABILITY_BOUNDARIES.map((row) => (
                <tr key={row.subsystem}>
                  <td className="px-5 py-3.5 font-medium text-ink-primary">{row.subsystem}</td>
                  <td className="px-4 py-3.5 text-ink-secondary">{row.browserCheck}</td>
                  <td className="px-4 py-3.5 text-ink-secondary">{row.androidApp}</td>
                  <td className="px-5 py-3.5 font-mono text-[12px] text-ink-muted">
                    {row.limitation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
