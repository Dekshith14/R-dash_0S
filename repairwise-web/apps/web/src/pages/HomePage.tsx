import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Search, Smartphone } from "lucide-react";
import { apiFetch, DiagnosticSymptomSummary } from "../lib/api";
import { formatDeviceTitle, formatInr } from "../lib/utils";
import { useMode } from "../context/ModeContext";

interface DeviceQuickItem {
  id: string;
  name: string;
  slug: string;
  modelNumber: string;
  releaseYear: number;
  brand: { name: string };
}

interface RepairPriceSummary {
  id: string;
  condition: string;
  componentCostInr: string | number;
  labourCostInr: string | number;
  totalCostInr: string | number;
  source: string;
  deviceModel: { name: string; modelNumber: string; brand: { name: string } };
  component: { name: string };
}

const SUBSYSTEM_INDEX = [
  {
    group: "Power & thermal",
    items: [
      { slug: "overheating", label: "Phone overheating" },
      { slug: "battery-drain", label: "Battery draining quickly" },
      { slug: "not-charging", label: "Phone not charging" },
      { slug: "slow-charging", label: "Slow charging" },
      { slug: "not-turning-on", label: "Phone not turning on" },
      { slug: "auto-shutoff", label: "Switching off automatically" },
    ],
  },
  {
    group: "Screen & touch",
    items: [
      { slug: "display-problems", label: "Lines, flicker or black screen" },
      { slug: "touchscreen-malfunction", label: "Touchscreen or ghost touch" },
      { slug: "fingerprint-sensor", label: "Fingerprint unlock failure" },
    ],
  },
  {
    group: "Audio & optics",
    items: [
      { slug: "speaker-failure", label: "Earpiece or speaker issue" },
      { slug: "microphone-failure", label: "Microphone not picking up" },
      { slug: "camera-malfunction", label: "Camera black, blur or OIS" },
    ],
  },
  {
    group: "Connectivity & speed",
    items: [
      { slug: "network-problems", label: "No SIM or weak network" },
      { slug: "wifi-bluetooth-problems", label: "Wi-Fi & Bluetooth drops" },
      { slug: "random-restarts", label: "Random restarts or bootloop" },
      { slug: "slow-performance", label: "Sluggish lag & frame drops" },
    ],
  },
];

const MANUFACTURERS = [
  { name: "Samsung", slug: "samsung" },
  { name: "Apple", slug: "apple" },
  { name: "OnePlus", slug: "oneplus" },
  { name: "Xiaomi", slug: "xiaomi" },
  { name: "Redmi", slug: "redmi" },
  { name: "Realme", slug: "realme" },
  { name: "Vivo", slug: "vivo" },
  { name: "Oppo", slug: "oppo" },
  { name: "Google", slug: "google" },
  { name: "Nothing", slug: "nothing" },
  { name: "Motorola", slug: "motorola" },
];

export function HomePage() {
  const navigate = useNavigate();
  const { mode, setMode } = useMode();

  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceResults, setDeviceResults] = useState<DeviceQuickItem[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<DeviceQuickItem | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const [symptoms, setSymptoms] = useState<DiagnosticSymptomSummary[]>([]);
  const [selectedSymptom, setSelectedSymptom] = useState("overheating");
  const [issueText, setIssueText] = useState("");

  const [priceSamples, setPriceSamples] = useState<RepairPriceSummary[]>([]);
  const [catalogTotals, setCatalogTotals] = useState<{ models: number; brands: number }>({
    models: 3921,
    brands: 44,
  });

  useEffect(() => {
    apiFetch<{ brands: Array<unknown>; totalDevices?: number }>("/devices/brands")
      .then((res) => {
        if (res.totalDevices) {
          setCatalogTotals({ models: res.totalDevices, brands: res.brands.length });
        }
      })
      .catch(() => {});

    apiFetch<{ symptoms: DiagnosticSymptomSummary[] }>("/diagnostics/symptoms")
      .then((res) => setSymptoms(res.symptoms))
      .catch(() => {});

    apiFetch<{ records: RepairPriceSummary[] }>("/pricing/repairs")
      .then((res) => {
        const seenBrands = new Set<string>();
        const diverse: RepairPriceSummary[] = [];
        for (const r of res.records) {
          if (!seenBrands.has(r.deviceModel.brand.name)) {
            seenBrands.add(r.deviceModel.brand.name);
            diverse.push(r);
          }
          if (diverse.length >= 6) break;
        }
        setPriceSamples(diverse.length > 0 ? diverse : res.records.slice(0, 6));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = deviceQuery.trim();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: "8" });
      if (q) params.set("q", q);
      apiFetch<{ devices: DeviceQuickItem[] }>(`/devices?${params.toString()}`)
        .then((res) => setDeviceResults(res.devices))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [deviceQuery]);

  function handleQuickStart(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedDevice) params.set("device", selectedDevice.slug);
    if (selectedSymptom) params.set("symptom", selectedSymptom);
    if (issueText.trim()) params.set("note", issueText.trim());
    params.set("step", selectedDevice ? "2" : "1");
    navigate(`/diagnose?${params.toString()}`);
  }

  return (
    <div>
      {/* 1. DIAGNOSTIC WORKBENCH HERO */}
      <section className="border-b border-[var(--p-hairline)] bg-stone-ground">
        <div className="mx-auto grid max-w-[1280px] gap-12 px-6 py-14 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6 lg:col-span-6"
          >
            <p className="tabular font-mono text-[12px] text-ink-muted">
              No sign-in required · {catalogTotals.models.toLocaleString()} smartphones across{" "}
              {catalogTotals.brands} brands
            </p>

            <h1 className="text-[38px] font-medium leading-[1.06] tracking-[-0.03em] text-ink-primary sm:text-[50px]">
              Know What&apos;s Wrong. Before You Pay for Repairs.
            </h1>

            <p className="max-w-[34rem] text-[17px] leading-[1.58] text-ink-secondary">
              Check what is actually failing on your phone, see whether it is software or hardware,
              and get the exact repair steps, spare part numbers, and fair INR pricing in one flow.
            </p>

            {/* Instant Phone Check Desk */}
            <form
              onSubmit={handleQuickStart}
              className="space-y-3 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-5"
            >
              <div className="relative">
                <label htmlFor="hero-device-search" className="block text-[12px] font-medium text-ink-secondary">
                  1. Your smartphone
                </label>
                <div className="relative mt-1.5">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                  />
                  <input
                    id="hero-device-search"
                    type="text"
                    value={
                      selectedDevice && !showDropdown
                        ? `${formatDeviceTitle(selectedDevice.brand.name, selectedDevice.name)} (${selectedDevice.modelNumber})`
                        : deviceQuery
                    }
                    onFocus={() => {
                      setShowDropdown(true);
                      if (selectedDevice) {
                        setDeviceQuery("");
                        setSelectedDevice(null);
                      }
                    }}
                    onChange={(e) => {
                      setDeviceQuery(e.target.value);
                      setSelectedDevice(null);
                      setShowDropdown(true);
                    }}
                    placeholder="Type model (Galaxy S23, iPhone 15, Redmi Note 13, Pixel 8)"
                    className="h-11 w-full rounded-md border border-[var(--p-hairline)] bg-stone-raised pl-9 pr-3 text-[14px] text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                </div>

                {showDropdown && deviceResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-[76px] z-30 max-h-60 overflow-y-auto rounded-md border border-[var(--p-hairline)] bg-stone-card shadow-lg">
                    {deviceResults.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDevice(d);
                          setDeviceQuery("");
                          setShowDropdown(false);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between border-b border-[var(--p-hairline)] px-3.5 py-2.5 text-left text-[13px] last:border-b-0 hover:bg-stone-raised"
                      >
                        <span className="font-medium text-ink-primary">
                          {formatDeviceTitle(d.brand.name, d.name)}
                        </span>
                        <span className="font-mono text-[12px] text-ink-muted">{d.modelNumber}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="hero-symptom-select" className="block text-[12px] font-medium text-ink-secondary">
                    2. What is wrong?
                  </label>
                  <select
                    id="hero-symptom-select"
                    value={selectedSymptom}
                    onChange={(e) => setSelectedSymptom(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary focus:border-accent focus:outline-none"
                  >
                    {symptoms.length === 0 ? (
                      <option value="overheating">Phone overheating</option>
                    ) : (
                      symptoms.map((s) => (
                        <option key={s.id} value={s.slug}>
                          {s.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="hero-note" className="block text-[12px] font-medium text-ink-secondary">
                    Short note (optional)
                  </label>
                  <input
                    id="hero-note"
                    type="text"
                    value={issueText}
                    onChange={(e) => setIssueText(e.target.value)}
                    placeholder="e.g. heats up on charger, shop quoted ₹3,000"
                    className="mt-1.5 h-11 w-full rounded-md border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-accent px-5 text-[14px] font-medium text-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-colors hover:bg-accent-hover"
                >
                  DIAGNOSE MY PHONE
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </button>

                <Link
                  to="/devices"
                  className="text-[13px] font-medium text-ink-secondary underline decoration-[var(--p-hairline)] underline-offset-4 hover:text-ink-primary hover:decoration-accent"
                >
                  EXPLORE DEVICES
                </Link>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-ink-muted">
              <span className="font-mono">Live screen, touch, audio, mic &amp; sensor checks included</span>
              <button
                type="button"
                onClick={() => setMode(mode === "beginner" ? "diy" : "beginner")}
                className="cursor-pointer font-medium text-ink-primary underline decoration-[var(--p-hairline)] underline-offset-4 hover:decoration-accent"
              >
                View: {mode === "diy" ? "DIY technical" : "Beginner plain"}
              </button>
            </div>
          </motion.div>

          {/* Right Workbench Visual + Clean Process Ledger */}
          <div className="space-y-4 lg:col-span-6">
            <div className="overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-card">
              <img
                src="/images/hero-workbench.jpg"
                alt="Disassembled smartphone midframe, lithium-ion cell, copper thermal shield, precision screwdriver, and multimeter probe on a matte workbench mat"
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="grid grid-cols-2 divide-y divide-[var(--p-hairline)] border-t border-[var(--p-hairline)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3.5">
                  <p className="font-mono text-[11px] text-accent">01 · Check</p>
                  <p className="mt-0.5 text-[13px] font-medium text-ink-primary">Test phone directly</p>
                </div>
                <div className="p-3.5">
                  <p className="font-mono text-[11px] text-accent">02 · Isolate</p>
                  <p className="mt-0.5 text-[13px] font-medium text-ink-primary">Find real cause</p>
                </div>
                <div className="p-3.5">
                  <p className="font-mono text-[11px] text-accent">03 · Fix</p>
                  <p className="mt-0.5 text-[13px] font-medium text-ink-primary">Follow safe steps</p>
                </div>
                <div className="p-3.5">
                  <p className="font-mono text-[11px] text-accent">04 · Parts</p>
                  <p className="mt-0.5 text-[13px] font-medium text-ink-primary">Match OEM &amp; INR</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INR COST REALITY BENCHMARK */}
      <section className="border-b border-[var(--p-hairline)] bg-stone-card py-16">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-5">
              <p className="font-mono text-[12px] text-accent">Repair cost transparency</p>
              <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-ink-primary sm:text-[34px]">
                Compare a ₹3,000 motherboard quote against actual component cost
              </h2>
              <p className="text-[16px] leading-[1.6] text-ink-secondary">
                Rapid drain and charging heat usually isolate to a worn cell or debris-packed port
                — not a failed motherboard. Verify Indian component and labour splits before paying.
              </p>
              <div className="pt-1">
                <Link
                  to="/cost-checker"
                  className="inline-flex items-center gap-2 text-[14px] font-medium text-accent hover:underline"
                >
                  Open Check My Repair Quote
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-ground lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[var(--p-hairline)] bg-stone-card px-5 py-3">
                <span className="text-[13px] font-medium text-ink-primary">
                  Verified Indian Repair Benchmarks (INR)
                </span>
                <span className="font-mono text-[12px] text-ink-muted">
                  Component + labour itemized
                </span>
              </div>

              <div className="overflow-x-auto bg-stone-card">
                <table className="w-full text-left text-[14px]">
                  <thead className="border-b border-[var(--p-hairline)] text-[12px] text-ink-muted">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Device &amp; component</th>
                      <th className="px-4 py-2.5 font-medium">Grade</th>
                      <th className="px-4 py-2.5 text-right font-medium">Part</th>
                      <th className="px-4 py-2.5 text-right font-medium">Labour</th>
                      <th className="px-5 py-2.5 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--p-hairline)]">
                    {priceSamples.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-ink-muted">
                          Loading INR repair records from database...
                        </td>
                      </tr>
                    ) : (
                      priceSamples.map((row) => (
                        <tr key={row.id} className="hover:bg-stone-raised">
                          <td className="px-5 py-3">
                            <p className="font-medium text-ink-primary">
                              {formatDeviceTitle(row.deviceModel.brand.name, row.deviceModel.name)}
                            </p>
                            <p className="font-mono text-[12px] text-ink-muted">
                              {row.component.name} · {row.deviceModel.modelNumber}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-[12px] text-ink-secondary">
                            {row.condition}
                          </td>
                          <td className="tabular px-4 py-3 text-right font-mono text-[13px] text-ink-secondary">
                            {formatInr(Number(row.componentCostInr))}
                          </td>
                          <td className="tabular px-4 py-3 text-right font-mono text-[13px] text-ink-muted">
                            {formatInr(Number(row.labourCostInr))}
                          </td>
                          <td className="tabular px-5 py-3 text-right font-mono text-[14px] font-medium text-ink-primary">
                            {formatInr(Number(row.totalCostInr))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ARCHITECTURAL SYMPTOM & BRAND INDEX (NO CARD GRID WALLPAPER) */}
      <section className="bg-stone-ground py-16">
        <div className="mx-auto max-w-[1280px] space-y-12 px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--p-hairline)] pb-5">
            <div>
              <h2 className="text-[28px] font-medium tracking-[-0.02em] text-ink-primary">
                Diagnostic symptom index
              </h2>
              <p className="mt-1 text-[15px] text-ink-secondary">
                Select what your phone is doing to open live hardware checks, root cause rules, and parts.
              </p>
            </div>
            <Link
              to="/diagnostic-centre"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-accent hover:underline"
            >
              Open browser hardware lab
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {SUBSYSTEM_INDEX.map((col) => (
              <div key={col.group} className="space-y-3">
                <h3 className="border-b border-ink-primary pb-2 font-mono text-[12px] font-medium text-ink-primary">
                  {col.group}
                </h3>
                <ul className="divide-y divide-[var(--p-hairline)]">
                  {col.items.map((item) => (
                    <li key={item.slug}>
                      <Link
                        to={`/diagnose?symptom=${item.slug}`}
                        className="flex items-center justify-between py-2.5 text-[14px] text-ink-secondary transition-colors hover:text-accent"
                      >
                        <span>{item.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-50" strokeWidth={1.5} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Quiet Manufacturers Directory Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--p-hairline)] pt-8">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-ink-muted">
                <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} /> Brands
              </span>
              {MANUFACTURERS.map((brand) => (
                <Link
                  key={brand.slug}
                  to={`/devices?brand=${brand.slug}`}
                  className="font-medium text-ink-secondary hover:text-accent"
                >
                  {brand.name}
                </Link>
              ))}
            </div>
            <Link
              to="/devices"
              className="inline-flex items-center gap-1 font-mono text-[12px] text-accent hover:underline"
            >
              Browse all {catalogTotals.models.toLocaleString()} models
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
