import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardList,
  Download,
  IndianRupee,
  Package,
  Printer,
  Search,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { apiFetch, DiagnosticSymptomSummary } from "../lib/api";
import { formatDeviceTitle, formatInr } from "../lib/utils";
import { useAuth } from "../context/AuthContext";
import { useMode } from "../context/ModeContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import {
  LiveCheckMeasurement,
  LiveHardwareChecks,
} from "../components/diagnostics/LiveHardwareChecks";

interface DeviceOption {
  id: string;
  name: string;
  slug: string;
  modelNumber: string;
  releaseYear: number;
  operatingSystem: string;
  chipset?: string | null;
  brand: { name: string };
  variants: Array<{
    id: string;
    variantName: string;
    exactModelCode: string;
    ramGb?: number | null;
    storageGb?: number | null;
    batteryCapacityMah?: number | null;
  }>;
  images?: Array<{ url: string; altText: string }>;
}

interface QuestionItem {
  id: string;
  code: string;
  prompt: string;
  technicalHelp?: string | null;
  isSafetyQuestion: boolean;
  answers: Array<{ id: string; code: string; label: string; triggersStop: boolean }>;
}

interface RepairGuideRecommendation {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  estimatedMinutes?: number | null;
  problemDescription: string;
  preparationNotes?: string | null;
  commonMistakes?: string | null;
  postRepairCheck?: string | null;
  sourceAttribution?: string | null;
  componentName?: string | null;
  isDeviceSpecific: boolean;
  tools: Array<{ name: string; specification?: string | null; isOptional: boolean }>;
  precautions: Array<{ severity: string; title: string; details: string }>;
  steps: Array<{
    stepNumber: number;
    title: string;
    instruction: string;
    warningNote?: string | null;
  }>;
}

interface RepairPriceRecommendation {
  id: string;
  componentSlug: string;
  componentName: string;
  condition: string;
  componentCostInr: number;
  labourCostInr: number;
  totalCostInr: number;
  warrantyText?: string | null;
  location: string;
  source: string;
  supplierName?: string | null;
}

interface CompatiblePartRecommendation {
  sparePartId: string;
  partName: string;
  partNumber: string | null;
  category: string;
  condition: string;
  matchType: "EXACT_MODEL_VERIFIED" | "MODEL_MATCH_UNVERIFIED";
  reason: string;
  prices: Array<{
    supplierName: string;
    priceInr: number;
    availability: string;
    warrantyText?: string | null;
  }>;
}

interface RunCheckResponse {
  sessionId: string;
  savedToAccount: boolean;
  evaluation: {
    isSafetyHalt: boolean;
    safetyMessage: string | null;
    overallConfidence: string;
    causes: Array<{
      componentSlug: string;
      componentName: string;
      title: string;
      classification: string;
      confidence: string;
      supportingEvidence: string[];
      missingEvidence: string[];
      recommendedTests: string[];
      nextSteps: string;
      isSafetyHalt: boolean;
    }>;
    recommendedAndroidTests: string[];
    limitations: string[];
  };
  aiExplanation: {
    provider: string;
    summary: string;
    keyTakeaways: string[];
    disclaimer: string;
  };
  recommendations: {
    diagnosedComponentSlugs: string[];
    repairGuides: RepairGuideRecommendation[];
    repairPrices: RepairPriceRecommendation[];
    otherDevicePrices: RepairPriceRecommendation[];
    compatibleParts: CompatiblePartRecommendation[];
  };
}

interface QuoteCheckInlineResponse {
  comparisonStatus: "INSUFFICIENT_DATA" | "COMPARED";
  assessment: string;
  message: string;
  marketRangeInr: { min: number; max: number } | null;
  questionsForTechnician: string[];
}

const SYMPTOM_KEYWORDS: Array<{ match: RegExp; slug: string; label: string }> = [
  { match: /hot|heat|warm|overheat|burn/i, slug: "overheating", label: "Phone overheating" },
  { match: /drain|battery life|drop|percent|30% to 0/i, slug: "battery-drain", label: "Battery draining quickly" },
  { match: /not charging|won't charge|no charge|dead usb/i, slug: "not-charging", label: "Phone not charging" },
  { match: /slow charge|hours to charge|loose cable/i, slug: "slow-charging", label: "Slow charging" },
  { match: /won't turn on|not turning on|dead|boot/i, slug: "not-turning-on", label: "Phone not turning on" },
  { match: /switch off|shut down|turning off/i, slug: "auto-shutoff", label: "Switching off automatically" },
  { match: /green line|pink line|black screen|flicker|dead pixel|display/i, slug: "display-problems", label: "Display problems" },
  { match: /touch|ghost|swipe|screen doesn't work|digitizer/i, slug: "touchscreen-malfunction", label: "Touchscreen malfunction" },
  { match: /speaker|earpiece|crackle|sound|audio|quiet/i, slug: "speaker-failure", label: "Speaker failure" },
  { match: /mic|microphone|can't hear me|voice/i, slug: "microphone-failure", label: "Microphone failure" },
  { match: /camera|focus|blur|lens|selfie|flash/i, slug: "camera-malfunction", label: "Camera malfunction" },
  { match: /sim|network|signal|no service|calls drop/i, slug: "network-problems", label: "Network problems" },
  { match: /wifi|wi-fi|bluetooth|range/i, slug: "wifi-bluetooth-problems", label: "Wi-Fi & Bluetooth" },
  { match: /restart|reboot|bootloop/i, slug: "random-restarts", label: "Random restarts" },
  { match: /slow|lag|freeze|hang|stutter/i, slug: "slow-performance", label: "Slow performance" },
  { match: /fingerprint|unlock|sensor|biometric/i, slug: "fingerprint-sensor", label: "Fingerprint sensor" },
];

export function DiagnosePage() {
  const [searchParams] = useSearchParams();
  const initialSlug = searchParams.get("symptom") || "";
  const initialDeviceSlug = searchParams.get("device") || "";
  const initialNote = searchParams.get("note") || "";
  const initialStep = Number(searchParams.get("step") || "1");

  const { token } = useAuth();
  const { mode } = useMode();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(initialStep === 2 ? 2 : 1);

  // Device state
  const [devices, setDevices] = useState<DeviceOption[]>([]);
  const [deviceSearch, setDeviceSearch] = useState("");
  const [selectedDevice, setSelectedDevice] = useState<DeviceOption | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");

  // Symptom & triage answers state
  const [symptoms, setSymptoms] = useState<DiagnosticSymptomSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialSlug || "overheating");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [description, setDescription] = useState(initialNote);
  const [swollenOrHot, setSwollenOrHot] = useState(false);

  // Live hardware probe state
  const [measurements, setMeasurements] = useState<LiveCheckMeasurement[]>([]);

  // Report & Further step state
  const [report, setReport] = useState<RunCheckResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline Quote Checker in Step 4
  const [quotedRupees, setQuotedRupees] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteResult, setQuoteResult] = useState<QuoteCheckInlineResponse | null>(null);

  useEffect(() => {
    apiFetch<{ symptoms: DiagnosticSymptomSummary[] }>("/diagnostics/symptoms")
      .then((symRes) => {
        setSymptoms(symRes.symptoms);
        if (!initialSlug && symRes.symptoms.length > 0 && !selectedSlug) {
          setSelectedSlug(symRes.symptoms[0].slug);
        }
      })
      .catch((err: Error) => setError(err.message));
  }, [initialSlug, selectedSlug]);

  useEffect(() => {
    if (initialDeviceSlug) {
      apiFetch<{ device: DeviceOption }>(`/devices/${initialDeviceSlug}`)
        .then((res) => {
          setSelectedDevice(res.device);
          setSelectedVariantId(res.device.variants?.[0]?.id ?? "");
        })
        .catch(() => {});
    }
  }, [initialDeviceSlug]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: "12" });
      if (deviceSearch.trim()) params.set("q", deviceSearch.trim());
      apiFetch<{ devices: DeviceOption[] }>(`/devices?${params.toString()}`)
        .then((res) => setDevices(res.devices))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [deviceSearch]);

  useEffect(() => {
    if (!selectedSlug) return;
    setSelectedAnswers({});
    apiFetch<{ symptom: { questions: QuestionItem[] } }>(
      `/diagnostics/symptoms/${selectedSlug}/questions`,
    )
      .then((res) => setQuestions(res.symptom.questions || []))
      .catch(() => setQuestions([]));
  }, [selectedSlug]);

  const activeSymptom = symptoms.find((s) => s.slug === selectedSlug);
  const safetyAnswerTriggered = questions.some((q) => {
    const pickedId = selectedAnswers[q.id];
    return q.answers.some((a) => a.id === pickedId && a.triggersStop);
  });
  const isSafetyStop = swollenOrHot || safetyAnswerTriggered;

  const suggestedKeywordSymptom =
    description.trim().length > 3
      ? SYMPTOM_KEYWORDS.find((k) => k.match.test(description))
      : undefined;

  function handleRecordMeasurement(item: LiveCheckMeasurement) {
    setMeasurements((prev) => {
      const idx = prev.findIndex((p) => p.metricKey === item.metricKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = item;
        return next;
      }
      return [...prev, item];
    });
  }

  async function runDiagnosticEvaluation() {
    setSubmitting(true);
    setError(null);
    setQuoteResult(null);
    try {
      const answerEntries = Object.entries(selectedAnswers).map(([questionId, answerId]) => ({
        questionId,
        answerId,
      }));

      const res = await apiFetch<RunCheckResponse>("/diagnostics/run-check", {
        method: "POST",
        token,
        body: JSON.stringify({
          deviceModelId: selectedDevice?.id,
          deviceVariantId: selectedVariantId || undefined,
          symptomSlug: selectedSlug,
          reportedDescription: description || undefined,
          mode,
          safetySwellingFlag: swollenOrHot,
          answers: answerEntries,
          measurements: measurements.map((m) => ({
            category: m.category,
            metricKey: m.metricKey,
            measuredValue: m.measuredValue,
            unit: m.unit ?? null,
            expectedRange: m.expectedRange ?? null,
            status: m.status,
            isInferred: m.isInferred,
            limitations: m.limitations ?? null,
          })),
        }),
      });

      setReport(res);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete check");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInlineQuoteCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!quotedRupees || !report) return;
    const topCause = report.evaluation.causes[0];
    setQuoteLoading(true);
    try {
      const res = await apiFetch<QuoteCheckInlineResponse>("/pricing/quote-check", {
        method: "POST",
        body: JSON.stringify({
          deviceModelId: selectedDevice?.id,
          componentSlug: topCause?.componentSlug,
          reportedProblem: activeSymptom?.name || description || "Smartphone fault",
          recommendedRepair: topCause ? `${topCause.componentName} service` : "Hardware inspection",
          componentName: topCause?.componentName || "Component",
          quotedTotalInr: Number(quotedRupees),
        }),
      });
      setQuoteResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quote check failed");
    } finally {
      setQuoteLoading(false);
    }
  }

  function downloadJsonReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `repairwise-diagnosis-${report.sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const stepsMeta = [
    { num: 1 as const, label: "Device & issue" },
    { num: 2 as const, label: "Check & triage" },
    { num: 3 as const, label: "What is wrong" },
    { num: 4 as const, label: "Fix, parts & cost" },
  ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-6 py-10 lg:px-8">
      {/* Header & Precision 4-Step Rail */}
      <div className="space-y-5 border-b border-[var(--p-hairline)] pb-6 print:hidden">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[12px] text-ink-muted">
              Instant phone check · {mode === "diy" ? "DIY technical detail" : "Beginner plain language"}
            </p>
            <h1 className="mt-1 text-[30px] font-medium tracking-[-0.02em] text-ink-primary sm:text-[34px]">
              Diagnose My Phone
            </h1>
          </div>
          {selectedDevice && (
            <div className="flex items-center gap-3 rounded-lg border border-[var(--p-hairline)] bg-stone-card px-3.5 py-2">
              {selectedDevice.images?.[0] && (
                <img
                  src={selectedDevice.images[0].url}
                  alt={selectedDevice.name}
                  className="h-9 w-9 object-contain"
                />
              )}
              <div className="text-[13px]">
                <p className="font-medium text-ink-primary">
                  {formatDeviceTitle(selectedDevice.brand.name, selectedDevice.name)}
                </p>
                <p className="font-mono text-[11px] text-ink-muted">{selectedDevice.modelNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="ml-2 cursor-pointer font-mono text-[11px] text-accent hover:underline"
              >
                Change
              </button>
            </div>
          )}
        </div>

        <nav aria-label="Diagnostic workflow steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stepsMeta.map((s) => {
            const isCurrent = step === s.num;
            const canClick = s.num <= 2 || Boolean(report);
            return (
              <button
                key={s.num}
                type="button"
                disabled={!canClick}
                onClick={() => {
                  if (canClick) setStep(s.num);
                }}
                className={`flex cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2.5 text-left text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isCurrent
                    ? "border-accent bg-stone-card font-medium text-ink-primary"
                    : "border-[var(--p-hairline)] bg-stone-surface/50 text-ink-secondary hover:bg-stone-card"
                }`}
              >
                <span
                  className={`font-mono text-[11px] ${isCurrent ? "text-accent" : "text-ink-muted"}`}
                >
                  0{s.num}
                </span>
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {isSafetyStop && (
        <div className="flex items-start gap-3 rounded-lg border border-red-700/30 bg-red-500/10 p-5 text-[14px] text-[var(--p-danger)]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} />
          <div className="space-y-1">
            <p className="font-medium">Critical safety stop: lithium-ion thermal or swelling hazard</p>
            <p className="text-ink-primary">
              Unplug your charger immediately, power down if safe, do not press the glass or run hardware
              stress tests, and have a technician inspect the cell physically.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-amber-700/30 bg-amber-500/10 p-4 text-[14px] text-[var(--p-warning)]">
          {error}
        </div>
      )}

      {/* =================================================== */}
      {/* STEP 1: DEVICE & SYMPTOM SELECTION */}
      {/* =================================================== */}
      {step === 1 && (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Device Model Search */}
          <div className="space-y-4 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6 lg:col-span-6">
            <div>
              <h2 className="text-[18px] font-medium text-ink-primary">
                1. Identify your smartphone
              </h2>
              <p className="mt-1 text-[13px] text-ink-secondary">
                Matches exact replacement part codes and Indian repair benchmarks where recorded.
              </p>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={deviceSearch}
                onChange={(e) => setDeviceSearch(e.target.value)}
                placeholder="Search brand, model or code (e.g. Samsung Galaxy S23, iPhone 15)"
                className="h-11 w-full rounded-md border border-[var(--p-hairline)] bg-stone-raised pl-9 pr-3 text-[14px] text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            {selectedDevice && (
              <div className="space-y-3 rounded-md border border-accent/40 bg-stone-raised p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-medium text-ink-primary">
                      {formatDeviceTitle(selectedDevice.brand.name, selectedDevice.name)}
                    </p>
                    <p className="font-mono text-[12px] text-ink-muted">
                      {selectedDevice.modelNumber} · {selectedDevice.releaseYear} ·{" "}
                      {selectedDevice.chipset || selectedDevice.operatingSystem}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDevice(null);
                      setSelectedVariantId("");
                    }}
                    className="cursor-pointer font-mono text-[12px] text-ink-muted hover:text-ink-primary"
                  >
                    Clear
                  </button>
                </div>

                {selectedDevice.variants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedDevice.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                          selectedVariantId === v.id
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-[var(--p-hairline)] bg-stone-card text-ink-secondary"
                        }`}
                      >
                        {v.variantName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="divide-y divide-[var(--p-hairline)] overflow-hidden rounded-md border border-[var(--p-hairline)]">
              {devices.slice(0, 7).map((d) => {
                const active = selectedDevice?.id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedDevice(d);
                      setSelectedVariantId(d.variants?.[0]?.id ?? "");
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                      active ? "bg-stone-raised font-medium text-accent" : "hover:bg-stone-raised"
                    }`}
                  >
                    <span className="truncate">{formatDeviceTitle(d.brand.name, d.name)}</span>
                    <span className="ml-3 shrink-0 font-mono text-[11px] text-ink-muted">
                      {d.modelNumber}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Describe & Choose Symptom */}
          <div className="space-y-4 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6 lg:col-span-6">
            <div>
              <h2 className="text-[18px] font-medium text-ink-primary">
                2. Describe or select the symptom
              </h2>
              <p className="mt-1 text-[13px] text-ink-secondary">
                Explain what went wrong in plain words, or pick from the diagnostic catalog.
              </p>
            </div>

            <div>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Phone heats up near camera, caller can't hear me, touchscreen freezes..."
                className="w-full rounded-md border border-[var(--p-hairline)] bg-stone-raised p-3 text-[14px] text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {suggestedKeywordSymptom && suggestedKeywordSymptom.slug !== selectedSlug && (
                <button
                  type="button"
                  onClick={() => setSelectedSlug(suggestedKeywordSymptom.slug)}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded border border-accent/40 bg-stone-raised px-2.5 py-1 text-[12px] text-accent"
                >
                  Suggested match: <strong className="font-medium">{suggestedKeywordSymptom.label}</strong> · Select
                </button>
              )}
            </div>

            <div className="grid max-h-[300px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {symptoms.map((s) => {
                const active = s.slug === selectedSlug;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSlug(s.slug)}
                    className={`cursor-pointer rounded-md border px-3 py-2.5 text-left text-[13px] transition-colors ${
                      active
                        ? "border-accent bg-stone-raised font-medium text-ink-primary"
                        : "border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:bg-stone-raised"
                    }`}
                  >
                    <p>{s.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {s.category?.name}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end border-t border-[var(--p-hairline)] pt-4">
              <Button type="button" onClick={() => setStep(2)}>
                Continue to check &amp; tests
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* STEP 2: INTERACTIVE HARDWARE CHECK + CONTEXTUAL QUESTIONS */}
      {/* =================================================== */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--p-hairline)] bg-stone-card px-5 py-4">
            <div className="space-y-0.5">
              <p className="font-mono text-[11px] text-ink-muted">Active investigation</p>
              <p className="text-[16px] font-medium text-ink-primary">
                {activeSymptom?.name || selectedSlug}
                {selectedDevice
                  ? ` · ${formatDeviceTitle(selectedDevice.brand.name, selectedDevice.name)}`
                  : " · General smartphone check"}
              </p>
            </div>
            {activeSymptom?.safetyAlert && (
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--p-warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                {activeSymptom.safetyAlert}
              </p>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--p-hairline)] bg-stone-card px-4 py-3 text-[13px]">
            <input
              type="checkbox"
              checked={swollenOrHot}
              onChange={(e) => setSwollenOrHot(e.target.checked)}
            />
            <span className="text-ink-primary">
              Safety halt check: back cover is lifting, battery looks swollen, or chassis feels burning hot.
            </span>
          </label>

          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left: Contextual Rule Questions */}
            <div className="space-y-5 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6 lg:col-span-6">
              <div>
                <h2 className="text-[18px] font-medium text-ink-primary">
                  Triage questions
                </h2>
                <p className="mt-1 text-[13px] text-ink-secondary">
                  Answer what you have noticed so our rule engine narrows down the faulty component.
                </p>
              </div>

              {questions.length === 0 ? (
                <p className="text-[14px] text-ink-muted">Loading targeted questions...</p>
              ) : (
                <div className="divide-y divide-[var(--p-hairline)]">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="space-y-2.5 py-4 first:pt-0 last:pb-0">
                      <p className="text-[15px] font-medium text-ink-primary">
                        {idx + 1}. {q.prompt}
                      </p>
                      {mode === "diy" && q.technicalHelp && (
                        <p className="text-[12px] text-ink-muted">{q.technicalHelp}</p>
                      )}
                      <div className="space-y-1.5 pt-1">
                        {q.answers.map((a) => {
                          const picked = selectedAnswers[q.id] === a.id;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [q.id]: a.id }))
                              }
                              className={`flex w-full cursor-pointer items-center justify-between rounded-md border px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                                picked
                                  ? "border-accent bg-stone-raised font-medium text-ink-primary"
                                  : "border-[var(--p-hairline)] bg-stone-card text-ink-secondary hover:bg-stone-raised"
                              }`}
                            >
                              <span>{a.label}</span>
                              {picked && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 border-t border-[var(--p-hairline)] pt-4">
                <label className="block text-[12px] font-medium text-ink-secondary">
                  Extra context (drops, moisture, update, or shop quote)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional details"
                  className="h-10 w-full rounded-md border border-[var(--p-hairline)] bg-stone-raised px-3 text-[13px] text-ink-primary placeholder:text-ink-muted"
                />
              </div>
            </div>

            {/* Right: Interactive Browser Hardware Checks */}
            <div className="space-y-4 lg:col-span-6">
              <LiveHardwareChecks
                activeSymptomSlug={selectedSlug}
                measurements={measurements}
                onRecordMeasurement={handleRecordMeasurement}
              />

              {measurements.length > 0 && (
                <div className="rounded-lg border border-[var(--p-hairline)] bg-stone-card p-4">
                  <p className="font-mono text-[11px] text-ink-muted">
                    {measurements.length} measurement(s) ready to combine with rule engine
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--p-hairline)] pt-5">
            <Button variant="outline" type="button" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Back to phone &amp; symptom
            </Button>
              <Button type="button" disabled={submitting} onClick={runDiagnosticEvaluation}>
                <ClipboardList className="h-4 w-4" strokeWidth={1.5} />
                {submitting ? "Checking evidence..." : "Diagnose what's wrong"}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* STEP 3: DIAGNOSIS VERDICT ("WHAT IS ACTUALLY WRONG") */}
      {/* =================================================== */}
      {step === 3 && report && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={report.evaluation.isSafetyHalt ? "danger" : "brand"}>
                  Confidence: {report.evaluation.overallConfidence}
                </Badge>
                <span className="font-mono text-[12px] text-ink-muted">
                  Session {report.sessionId.slice(0, 12)}
                </span>
              </div>
              <h2 className="text-[26px] font-medium tracking-[-0.02em] text-ink-primary">
                {report.evaluation.isSafetyHalt
                  ? "Critical Safety Hazard Detected"
                  : report.evaluation.causes[0]?.title || "Further Hardware Evidence Needed"}
              </h2>
            </div>

            {!report.evaluation.isSafetyHalt && (
              <Button type="button" onClick={() => setStep(4)}>
                Next step: Fix, cost &amp; parts
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            )}
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6">
            <div className="flex items-center gap-2 text-[13px] font-medium text-ink-primary">
              <Bot className="h-4 w-4 text-accent" strokeWidth={1.5} />
              <span>Evidence summary ({report.aiExplanation.provider})</span>
            </div>
            <p className="text-[16px] leading-[1.6] text-ink-primary">{report.aiExplanation.summary}</p>
            <p className="text-[12px] text-ink-muted">{report.aiExplanation.disclaimer}</p>
          </div>

          <div className="space-y-3">
            <h3 className="text-[18px] font-medium text-ink-primary">Ranked probable causes</h3>
            {report.evaluation.causes.length === 0 ? (
              <div className="rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6 text-[14px] text-ink-secondary">
                No specific fault rule matched yet. Run one of the live tests in Step 2 or connect RepairWise Android
                to upload battery/charging telemetry before paying for parts.
              </div>
            ) : (
              <div className="divide-y divide-[var(--p-hairline)] overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-card">
                {report.evaluation.causes.map((c, idx) => (
                  <div key={`${c.componentSlug}-${c.title}`} className="space-y-3 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[12px] text-accent">#{idx + 1}</span>
                        <h4 className="text-[17px] font-medium text-ink-primary">{c.title}</h4>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="amber">{c.classification.replace("_", " ")}</Badge>
                        <Badge variant="brand">{c.confidence}</Badge>
                      </div>
                    </div>

                    <p className="text-[14px] leading-[1.6] text-ink-secondary">{c.nextSteps}</p>

                    <div className="grid gap-3 pt-1 text-[13px] sm:grid-cols-2">
                      {c.supportingEvidence.length > 0 && (
                        <div className="rounded border border-[var(--p-hairline)] bg-stone-raised p-3">
                          <p className="font-mono text-[11px] text-[var(--p-positive)]">Observed evidence</p>
                          <p className="mt-1 text-ink-primary">{c.supportingEvidence.join("; ")}</p>
                        </div>
                      )}
                      {c.missingEvidence.length > 0 && (
                        <div className="rounded border border-[var(--p-hairline)] bg-stone-raised p-3">
                          <p className="font-mono text-[11px] text-ink-muted">Verify before paying</p>
                          <p className="mt-1 text-ink-secondary">{c.missingEvidence.join("; ")}</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {measurements.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-card">
              <div className="border-b border-[var(--p-hairline)] px-5 py-3">
                <h3 className="text-[14px] font-medium text-ink-primary">
                  Measurements included in this check
                </h3>
              </div>
              <div className="divide-y divide-[var(--p-hairline)]">
                {measurements.map((m) => (
                  <div key={m.metricKey} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-[13px]">
                    <span className="text-ink-primary">{m.label}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-ink-secondary">{m.measuredValue || "Unavailable"}</span>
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
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--p-hairline)] pt-5">
            <Button variant="outline" type="button" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Back to checks
            </Button>
            <Button type="button" onClick={() => { setStep(4); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              Further step: Recommended fix, parts &amp; cost
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* STEP 4: FURTHER STEP — RECOMMENDED FIX, PARTS & COST */}
      {/* =================================================== */}
      {step === 4 && report && (
        <div className="space-y-8" id="diagnostic-report-printable">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--p-hairline)] pb-5 print:hidden">
            <div>
              <p className="font-mono text-[12px] text-accent">Further step · Action plan</p>
              <h2 className="mt-0.5 text-[28px] font-medium tracking-[-0.02em] text-ink-primary">
                Recommended Fix, Parts &amp; Fair Cost
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={downloadJsonReport}>
                <Download className="h-4 w-4" strokeWidth={1.5} /> Export JSON
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" strokeWidth={1.5} /> Print / PDF
              </Button>
            </div>
          </div>

          {/* 4A. Recommended Step-by-Step Fixes */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-accent" strokeWidth={1.5} />
              <h3 className="text-[20px] font-medium text-ink-primary">
                Recommended fix procedure
              </h3>
            </div>

            {report.recommendations.repairGuides.length === 0 ? (
              <div className="rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6 text-[14px] text-ink-secondary">
                No automated DIY guide matches cleanly here — follow the verification steps from Step 3 and request a targeted component check from a technician.
              </div>
            ) : (
              <div className="space-y-4">
                {report.recommendations.repairGuides.map((g) => (
                  <div
                    key={g.id}
                    className="space-y-4 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={g.difficulty === "PROFESSIONAL_ONLY" ? "danger" : "emerald"}>
                            {g.difficulty.replace("_", " ")}
                          </Badge>
                          {g.isDeviceSpecific && <Badge variant="brand">Model-specific</Badge>}
                          {g.estimatedMinutes && (
                            <span className="tabular font-mono text-[12px] text-ink-muted">
                              ~{g.estimatedMinutes} min
                            </span>
                          )}
                        </div>
                        <h4 className="text-[19px] font-medium text-ink-primary">{g.title}</h4>
                        <p className="text-[14px] text-ink-secondary">{g.problemDescription}</p>
                      </div>
                      <Link
                        to={`/guides/${g.slug}`}
                        className="inline-flex shrink-0 items-center gap-1 font-mono text-[12px] text-accent hover:underline"
                      >
                        Full guide view <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Link>
                    </div>

                    {g.precautions.length > 0 && (
                      <div className="rounded border border-amber-700/25 bg-amber-500/10 p-3.5 text-[13px] text-ink-primary">
                        {g.precautions.map((p, i) => (
                          <p key={i}>
                            <strong className="font-medium">{p.title}:</strong> {p.details}
                          </p>
                        ))}
                      </div>
                    )}

                    {g.tools.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-[12px]">
                        <span className="font-mono text-ink-muted">Tools:</span>
                        {g.tools.map((t, i) => (
                          <span
                            key={i}
                            className="rounded border border-[var(--p-hairline)] bg-stone-raised px-2 py-0.5 text-ink-primary"
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {g.steps.length > 0 && (
                      <ol className="divide-y divide-[var(--p-hairline)] border-t border-[var(--p-hairline)] pt-2">
                        {g.steps.map((st) => (
                          <li key={st.stepNumber} className="grid gap-1 py-2.5 sm:grid-cols-12 sm:gap-4">
                            <span className="font-mono text-[12px] text-accent sm:col-span-3">
                              Step {st.stepNumber} · {st.title}
                            </span>
                            <span className="text-[14px] text-ink-secondary sm:col-span-9">
                              {st.instruction}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}

                    {g.postRepairCheck && (
                      <p className="border-t border-[var(--p-hairline)] pt-3 text-[13px] text-ink-muted">
                        Post-fix check: {g.postRepairCheck}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4B. Exact Compatible Spare Parts + INR Cost Reality */}
          {!report.evaluation.isSafetyHalt && (
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Compatible Parts */}
              <div className="space-y-4 lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-[19px] font-medium text-ink-primary">
                    <Package className="h-4 w-4 text-accent" strokeWidth={1.5} />
                    Compatible replacement parts
                  </h3>
                  <Link
                    to={
                      selectedDevice
                        ? `/parts?modelNumber=${encodeURIComponent(selectedDevice.modelNumber)}`
                        : "/parts"
                    }
                    className="inline-flex items-center gap-1 font-mono text-[12px] text-accent hover:underline"
                  >
                    Parts directory <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </div>

                {report.recommendations.compatibleParts.length === 0 ? (
                  <div className="space-y-2 rounded-lg border border-[var(--p-hairline)] bg-stone-card p-5 text-[14px] text-ink-secondary">
                    <p className="font-medium text-ink-primary">
                      No exact pre-matched part listing stored for{" "}
                      {selectedDevice
                        ? formatDeviceTitle(selectedDevice.brand.name, selectedDevice.name)
                        : "an unlisted device"}{" "}
                      yet.
                    </p>
                    <p>
                      Always verify the exact OEM model code{" "}
                      {selectedDevice ? `(${selectedDevice.modelNumber})` : ""} before ordering.
                      RepairWise never fabricates stock or part codes.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--p-hairline)] overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-card">
                    {report.recommendations.compatibleParts.map((part) => (
                      <div key={part.sparePartId} className="space-y-2 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[15px] font-medium text-ink-primary">
                            {part.partName}
                          </span>
                          <Badge variant={part.matchType === "EXACT_MODEL_VERIFIED" ? "emerald" : "amber"}>
                            {part.condition}
                          </Badge>
                        </div>
                        {part.partNumber && (
                          <p className="font-mono text-[12px] text-accent">
                            OEM / Part # {part.partNumber}
                          </p>
                        )}
                        <p className="text-[13px] text-ink-secondary">{part.reason}</p>
                        {part.prices.map((pr, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between border-t border-[var(--p-hairline)] pt-2 text-[13px]"
                          >
                            <span className="text-ink-secondary">
                              {pr.supplierName} · {pr.availability.replace("_", " ")}
                            </span>
                            <span className="tabular font-mono font-medium text-ink-primary">
                              {formatInr(pr.priceInr)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Expected INR Repair Cost + Inline Shop Quote Checker */}
              <div className="space-y-4 lg:col-span-6">
                <h3 className="flex items-center gap-2 text-[19px] font-medium text-ink-primary">
                  <IndianRupee className="h-4 w-4 text-accent" strokeWidth={1.5} />
                  Expected INR cost &amp; quote check
                </h3>

                <div className="overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-card">
                  {report.recommendations.repairPrices.length > 0 ||
                  report.recommendations.otherDevicePrices.length > 0 ? (
                    <table className="w-full text-left text-[13px]">
                      <thead className="border-b border-[var(--p-hairline)] text-[12px] text-ink-muted">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Component / Grade</th>
                          <th className="px-3 py-2.5 text-right font-medium">Part</th>
                          <th className="px-3 py-2.5 text-right font-medium">Labour</th>
                          <th className="px-4 py-2.5 text-right font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--p-hairline)]">
                        {(report.recommendations.repairPrices.length > 0
                          ? report.recommendations.repairPrices
                          : report.recommendations.otherDevicePrices
                        ).map((p) => (
                          <tr key={p.id}>
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-ink-primary">{p.componentName}</p>
                              <p className="font-mono text-[11px] text-ink-muted">
                                {p.condition} · {p.supplierName || p.source}
                              </p>
                            </td>
                            <td className="tabular px-3 py-2.5 text-right font-mono text-ink-secondary">
                              {formatInr(p.componentCostInr)}
                            </td>
                            <td className="tabular px-3 py-2.5 text-right font-mono text-ink-muted">
                              {formatInr(p.labourCostInr)}
                            </td>
                            <td className="tabular px-4 py-2.5 text-right font-mono font-medium text-ink-primary">
                              {formatInr(p.totalCostInr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="p-5 text-[13px] text-ink-secondary">
                      No device-specific INR pricing record exists on file yet for this variant. Compare against general shop questions below before approving work.
                    </p>
                  )}

                  {/* Inline Quote Checker */}
                  <form
                    onSubmit={handleInlineQuoteCheck}
                    className="space-y-3 border-t border-[var(--p-hairline)] bg-stone-raised p-4"
                  >
                    <label className="block text-[13px] font-medium text-ink-primary">
                      Did a repair shop quote you a price? Verify it in ₹
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0}
                        value={quotedRupees}
                        onChange={(e) => setQuotedRupees(e.target.value)}
                        placeholder="e.g. 3000"
                        className="tabular h-10 flex-1 rounded-md border border-[var(--p-hairline)] bg-stone-card px-3 font-mono text-[14px] text-ink-primary"
                      />
                      <Button type="submit" size="sm" disabled={quoteLoading || !quotedRupees}>
                        {quoteLoading ? "Checking..." : "Verify quote"}
                      </Button>
                    </div>
                    {quoteResult && (
                      <div className="space-y-2 border-t border-[var(--p-hairline)] pt-3 text-[13px]">
                        <Badge
                          variant={
                            quoteResult.assessment === "WITHIN_RECORDED_RANGE"
                              ? "emerald"
                              : "amber"
                          }
                        >
                          {quoteResult.assessment.replace(/_/g, " ")}
                        </Badge>
                        <p className="text-ink-primary">{quoteResult.message}</p>
                        <ul className="list-disc space-y-1 pl-4 text-[12px] text-ink-secondary">
                          {quoteResult.questionsForTechnician.slice(0, 3).map((q, i) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </form>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--p-hairline)] pt-5 print:hidden">
            <Button variant="outline" type="button" onClick={() => setStep(3)}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Back to diagnosis
            </Button>
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setReport(null);
                setMeasurements([]);
                setStep(1);
              }}
            >
              Start another phone check
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
