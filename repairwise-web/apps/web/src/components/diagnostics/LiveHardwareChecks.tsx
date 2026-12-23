import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Battery,
  Camera,
  CheckCircle2,
  Cpu,
  Grid3X3,
  Mic,
  Monitor,
  Play,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from "lucide-react";

export type CheckStatus =
  | "PASSED"
  | "ATTENTION_REQUIRED"
  | "FAILED"
  | "UNSUPPORTED"
  | "INCONCLUSIVE";

export interface LiveCheckMeasurement {
  id: string;
  label: string;
  category: "battery" | "display" | "audio" | "camera" | "sensor" | "cpu" | "connectivity";
  metricKey: string;
  measuredValue: string | null;
  unit?: string | null;
  expectedRange?: string | null;
  status: CheckStatus;
  isInferred: boolean;
  limitations?: string | null;
}

type ProbeKey = "touch" | "display" | "speaker" | "mic" | "camera" | "system";

const SYMPTOM_PROBE_PRIORITY: Record<string, ProbeKey[]> = {
  "touchscreen-malfunction": ["touch", "display", "system"],
  "display-problems": ["display", "touch", "system"],
  "speaker-failure": ["speaker", "mic", "system"],
  "microphone-failure": ["mic", "speaker", "system"],
  "camera-malfunction": ["camera", "system"],
  overheating: ["system", "display", "camera"],
  "battery-drain": ["system", "display", "speaker"],
  "not-charging": ["system"],
  "slow-charging": ["system"],
  "not-turning-on": ["display", "system"],
  "auto-shutoff": ["system"],
  "slow-performance": ["system", "touch"],
  "random-restarts": ["system"],
  "fingerprint-sensor": ["touch", "system"],
  "network-problems": ["system"],
  "wifi-bluetooth-problems": ["system"],
};

const DISPLAY_PLATES = [
  { name: "White uniformity", bg: "#ffffff", fg: "#18181b" },
  { name: "Pure red", bg: "#dc2626", fg: "#ffffff" },
  { name: "Pure green", bg: "#16a34a", fg: "#ffffff" },
  { name: "Pure blue", bg: "#2563eb", fg: "#ffffff" },
  { name: "Deep black", bg: "#09090b", fg: "#e4e4e7" },
];

interface LiveHardwareChecksProps {
  activeSymptomSlug?: string;
  measurements: LiveCheckMeasurement[];
  onRecordMeasurement: (item: LiveCheckMeasurement) => void;
  showAllByDefault?: boolean;
}

export function LiveHardwareChecks({
  activeSymptomSlug,
  measurements,
  onRecordMeasurement,
  showAllByDefault = false,
}: LiveHardwareChecksProps) {
  const [showAll, setShowAll] = useState(showAllByDefault);

  // Touch matrix state (24 zones)
  const [touchedCells, setTouchedCells] = useState<Set<number>>(new Set());
  const [maxTouchPoints, setMaxTouchPoints] = useState(1);
  const [isPointerDown, setIsPointerDown] = useState(false);

  // Display color inspection state
  const [plateIdx, setPlateIdx] = useState<number | null>(null);

  // Speaker audio state
  const [playingChannel, setPlayingChannel] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Microphone check state
  const [micActive, setMicActive] = useState(false);
  const [micPeakDb, setMicPeakDb] = useState<number | null>(null);
  const [micUrl, setMicUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);

  // Camera check state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const [cameraRes, setCameraRes] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // System / Sensor / Browser probe state
  const [runningSystemProbe, setRunningSystemProbe] = useState(false);
  const [systemSnapshot, setSystemSnapshot] = useState<{
    fps?: number;
    maxFrameMs?: number;
    sensorDetected?: boolean;
    batteryLevelPct?: number | null;
    batteryCharging?: boolean | null;
    networkType?: string | null;
  } | null>(null);

  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {});
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const visibleProbes = useMemo<ProbeKey[]>(() => {
    if (showAll) return ["system", "touch", "display", "speaker", "mic", "camera"];
    const prioritized =
      (activeSymptomSlug && SYMPTOM_PROBE_PRIORITY[activeSymptomSlug]) || ["system", "touch", "display"];
    return prioritized;
  }, [activeSymptomSlug, showAll]);

  function getStatusFor(metricKey: string): LiveCheckMeasurement | undefined {
    return measurements.find((m) => m.metricKey === metricKey);
  }

  function statusDotClass(status?: CheckStatus) {
    if (status === "PASSED") return "bg-[var(--p-positive)]";
    if (status === "FAILED") return "bg-[var(--p-danger)]";
    if (status === "ATTENTION_REQUIRED") return "bg-[var(--p-warning)]";
    if (status === "UNSUPPORTED") return "bg-ink-muted";
    return "bg-[var(--p-hairline)]";
  }

  function handleCellHit(idx: number) {
    setTouchedCells((prev) => {
      if (prev.has(idx)) return prev;
      const next = new Set(prev);
      next.add(idx);
      if (next.size === 24) {
        onRecordMeasurement({
          id: "touch_dead_zones",
          label: "Touchscreen Digitizer Grid",
          category: "display",
          metricKey: "touch_dead_zones",
          measuredValue: "24/24 zones responsive",
          unit: "zones",
          expectedRange: "24/24 zones",
          status: "PASSED",
          isInferred: false,
        });
      }
      return next;
    });
  }

  function playSpeakerTone(pan: -1 | 0 | 1, label: string) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner();
      osc.type = "sine";
      osc.frequency.setValueAtTime(380, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(840, ctx.currentTime + 0.9);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0);
      panner.pan.value = pan;

      osc.connect(panner);
      panner.connect(gain);
      gain.connect(ctx.destination);

      setPlayingChannel(label);
      osc.start();
      osc.stop(ctx.currentTime + 1.05);
      osc.onended = () => setPlayingChannel(null);
    } catch {
      onRecordMeasurement({
        id: "speaker_audio_test",
        label: "Audio Output Playback",
        category: "audio",
        metricKey: "speaker_audio_test",
        measuredValue: null,
        status: "UNSUPPORTED",
        isInferred: false,
        limitations: "Browser blocked or does not support Web Audio output.",
      });
    }
  }

  async function startMicCheck() {
    setMicError(null);
    setMicUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      setMicActive(true);

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let peakSignal = 0;

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let maxDev = 0;
        for (let i = 0; i < data.length; i++) {
          const dev = Math.abs(data[i] - 128);
          if (dev > maxDev) maxDev = dev;
        }
        const pct = Math.round((maxDev / 128) * 100);
        if (pct > peakSignal) peakSignal = pct;
        setMicPeakDb(pct);
        micRafRef.current = requestAnimationFrame(tick);
      };
      micRafRef.current = requestAnimationFrame(tick);

      const recorder = typeof MediaRecorder !== "undefined" ? new MediaRecorder(stream) : null;
      const chunks: BlobPart[] = [];
      if (recorder) {
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: "audio/webm" });
            setMicUrl(URL.createObjectURL(blob));
          }
        };
        recorder.start();
      }

      setTimeout(() => {
        if (recorder && recorder.state !== "inactive") recorder.stop();
        if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
        setMicActive(false);

        const detected = peakSignal >= 3;
        onRecordMeasurement({
          id: "mic_capture_test",
          label: "Microphone Voice Capture",
          category: "audio",
          metricKey: "mic_capture_test",
          measuredValue: `Peak ${peakSignal}% amplitude`,
          unit: "%",
          expectedRange: "> 5% when speaking",
          status: detected ? "PASSED" : "ATTENTION_REQUIRED",
          isInferred: false,
          limitations: detected
            ? "Voice amplitude detected; play back recording to inspect clarity."
            : "Very low input amplitude recorded — confirm microphone wasn't silent or grille blocked.",
        });
      }, 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Microphone permission denied or absent";
      setMicError(msg);
      setMicActive(false);
      onRecordMeasurement({
        id: "mic_capture_test",
        label: "Microphone Voice Capture",
        category: "audio",
        metricKey: "mic_capture_test",
        measuredValue: null,
        status: "UNSUPPORTED",
        isInferred: false,
        limitations: msg,
      });
    }
  }

  async function toggleCamera(facing: "environment" | "user" = cameraFacing) {
    setCameraError(null);
    if (cameraActive && cameraFacing === facing) {
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
      setCameraActive(false);
      return;
    }

    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing },
      });
      cameraStreamRef.current = stream;
      setCameraFacing(facing);
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            const resText = `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`;
            setCameraRes(resText);
            onRecordMeasurement({
              id: "camera_preview_test",
              label: `Camera Stream (${facing === "environment" ? "Rear" : "Front"})`,
              category: "camera",
              metricKey: "camera_preview_test",
              measuredValue: `${facing === "environment" ? "Rear" : "Front"} stream ${resText}`,
              status: videoRef.current.videoWidth > 0 ? "PASSED" : "FAILED",
              isInferred: false,
            });
          }
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Camera unavailable or permission blocked";
      setCameraError(msg);
      setCameraActive(false);
      onRecordMeasurement({
        id: "camera_preview_test",
        label: "Camera Hardware Stream",
        category: "camera",
        metricKey: "camera_preview_test",
        measuredValue: null,
        status: "UNSUPPORTED",
        isInferred: false,
        limitations: msg,
      });
    }
  }

  async function runSystemHardwareProbe() {
    setRunningSystemProbe(true);

    // 1. Frame pacing & JS CPU stability (1.1s real timing window)
    const frameIntervals: number[] = [];
    await new Promise<void>((resolve) => {
      let last = performance.now();
      const start = last;
      const step = (now: number) => {
        frameIntervals.push(now - last);
        last = now;
        if (now - start < 1100) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });

    const avgMs =
      frameIntervals.reduce((a, b) => a + b, 0) / Math.max(1, frameIntervals.length);
    const fps = Math.round(1000 / Math.max(8, avgMs));
    const maxFrameMs = Math.round(Math.max(...frameIntervals, 16));

    // 2. Motion sensor check
    let sensorDetected = false;
    try {
      const devMotion = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (typeof devMotion?.requestPermission === "function") {
        await devMotion.requestPermission();
      }
      sensorDetected = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => {
          window.removeEventListener("devicemotion", onMotion);
          resolve(false);
        }, 450);
        const onMotion = () => {
          clearTimeout(timer);
          window.removeEventListener("devicemotion", onMotion);
          resolve(true);
        };
        window.addEventListener("devicemotion", onMotion, { once: true });
      });
    } catch {
      sensorDetected = false;
    }

    // 3. Browser Battery Status API (supported on Chromium Android/Desktop; restricted on iOS)
    let batteryLevelPct: number | null = null;
    let batteryCharging: boolean | null = null;
    try {
      const navAny = navigator as Navigator & {
        getBattery?: () => Promise<{ level: number; charging: boolean }>;
      };
      if (typeof navAny.getBattery === "function") {
        const batt = await navAny.getBattery();
        batteryLevelPct = Math.round(batt.level * 100);
        batteryCharging = Boolean(batt.charging);
      }
    } catch {
      batteryLevelPct = null;
    }

    // 4. Connection type
    const navConn = (navigator as Navigator & {
      connection?: { effectiveType?: string; downlink?: number };
    }).connection;
    const networkType = navigator.onLine
      ? navConn?.effectiveType
        ? `${navConn.effectiveType.toUpperCase()} (${navConn.downlink ?? "?"} Mbps est)`
        : "Online"
      : "Offline";

    setSystemSnapshot({
      fps,
      maxFrameMs,
      sensorDetected,
      batteryLevelPct,
      batteryCharging,
      networkType,
    });

    onRecordMeasurement({
      id: "frame_pacing_fps",
      label: "UI Frame Pacing Stability",
      category: "cpu",
      metricKey: "frame_pacing_fps",
      measuredValue: String(fps),
      unit: "fps",
      expectedRange: "50–120 fps",
      status: fps < 30 || maxFrameMs > 80 ? "ATTENTION_REQUIRED" : "PASSED",
      isInferred: false,
      limitations: "Measures browser frame cadence under current thermal load; Android APK adds per-core MHz.",
    });

    onRecordMeasurement({
      id: "sensor_motion_test",
      label: "Accelerometer / Motion Event",
      category: "sensor",
      metricKey: "sensor_motion_test",
      measuredValue: sensorDetected ? "Live events detected" : null,
      status: sensorDetected ? "PASSED" : "UNSUPPORTED",
      isInferred: false,
      limitations: sensorDetected
        ? undefined
        : "No motion event stream (normal on stationary desktop or Safari before motion permission).",
    });

    if (batteryLevelPct !== null) {
      onRecordMeasurement({
        id: "web_battery_level",
        label: "Battery State (Web API)",
        category: "battery",
        metricKey: "web_battery_level",
        measuredValue: `${batteryLevelPct}% · ${batteryCharging ? "Charging" : "Discharging"}`,
        status: "PASSED",
        isInferred: false,
        limitations: "Browser sandboxes omit cell temperature (°C), voltage (mV), and current (µA) — use RepairWise Android for those.",
      });
    } else {
      onRecordMeasurement({
        id: "web_battery_level",
        label: "Battery State (Web API)",
        category: "battery",
        metricKey: "web_battery_level",
        measuredValue: null,
        status: "UNSUPPORTED",
        isInferred: false,
        limitations: "Browser restricted Battery Status API; temperature & voltage require RepairWise Android app.",
      });
    }

    setRunningSystemProbe(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-medium text-ink-primary">Live Hardware Self-Checks</p>
          <p className="text-[12px] text-ink-muted">
            Run interactive tests directly in your browser. Restricted sensors stay honestly marked unavailable.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="cursor-pointer font-mono text-[12px] text-accent hover:underline"
        >
          {showAll ? "Prioritize relevant checks" : "Show all 6 hardware probes"}
        </button>
      </div>

      {/* Fullscreen Display Plate Overlay */}
      {plateIdx !== null && (
        <div
          role="dialog"
          aria-label="Display dead pixel and uniformity plate"
          onClick={() => {
            if (plateIdx < DISPLAY_PLATES.length - 1) setPlateIdx(plateIdx + 1);
            else setPlateIdx(null);
          }}
          style={{ backgroundColor: DISPLAY_PLATES[plateIdx].bg, color: DISPLAY_PLATES[plateIdx].fg }}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center p-6 text-center select-none"
        >
          <p className="text-[16px] font-medium">
            Plate {plateIdx + 1}/{DISPLAY_PLATES.length}: {DISPLAY_PLATES[plateIdx].name}
          </p>
          <p className="mt-2 text-[13px] opacity-80">
            Inspect evenly for dead pixels, dark blotches, or pink/green lines. Tap anywhere for next plate.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPlateIdx(null);
            }}
            className="mt-6 rounded-md border border-current/30 px-4 py-2 text-[13px] font-medium"
          >
            Exit test
          </button>
        </div>
      )}

      <div className="divide-y divide-[var(--p-hairline)] overflow-hidden rounded-lg border border-[var(--p-hairline)] bg-stone-card">
        {/* 1. System / Power / Motion / Frame-Pacing */}
        {visibleProbes.includes("system") && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2 w-2 rounded-full ${statusDotClass(getStatusFor("frame_pacing_fps")?.status)}`}
                />
                <Cpu className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="text-[14px] font-medium text-ink-primary">
                  System, Sensors &amp; Battery Probe
                </span>
              </div>
              <button
                type="button"
                disabled={runningSystemProbe}
                onClick={runSystemHardwareProbe}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-3 text-[12px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60"
              >
                <Activity className="h-3.5 w-3.5" strokeWidth={1.5} />
                {runningSystemProbe ? "Measuring..." : systemSnapshot ? "Re-run probe" : "Run 1s probe"}
              </button>
            </div>

            {systemSnapshot && (
              <div className="grid grid-cols-2 gap-3 border-t border-[var(--p-hairline)] pt-3 text-[12px] sm:grid-cols-4">
                <div>
                  <p className="text-ink-muted">Frame cadence</p>
                  <p className="tabular font-mono font-medium text-ink-primary">
                    {systemSnapshot.fps} fps (max {systemSnapshot.maxFrameMs}ms)
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted">Battery API</p>
                  <p className="tabular font-mono font-medium text-ink-primary">
                    {systemSnapshot.batteryLevelPct !== null && systemSnapshot.batteryLevelPct !== undefined
                      ? `${systemSnapshot.batteryLevelPct}% ${systemSnapshot.batteryCharging ? "charging" : "discharging"}`
                      : "Restricted by browser"}
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted">Motion sensor</p>
                  <p className="font-mono font-medium text-ink-primary">
                    {systemSnapshot.sensorDetected ? "Live events" : "Unavailable / stationary"}
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted">Connection</p>
                  <p className="font-mono font-medium text-ink-primary">{systemSnapshot.networkType}</p>
                </div>
              </div>
            )}

            <p className="flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
              <Battery className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              Note: Battery temperature (°C), mV voltage, and mA charge rate require the Android app.
            </p>
          </div>
        )}

        {/* 2. Touch Digitizer Grid */}
        {visibleProbes.includes("touch") && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2 w-2 rounded-full ${statusDotClass(getStatusFor("touch_dead_zones")?.status)}`}
                />
                <Grid3X3 className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="text-[14px] font-medium text-ink-primary">
                  Touchscreen Digitizer Matrix
                </span>
              </div>
              <span className="tabular font-mono text-[12px] text-ink-muted">
                {touchedCells.size}/24 zones · max {maxTouchPoints} touch pts
              </span>
            </div>

            <div
              onPointerDown={(e) => {
                setIsPointerDown(true);
                if ((e as unknown as TouchEvent).touches?.length) {
                  setMaxTouchPoints((m) => Math.max(m, (e as unknown as TouchEvent).touches.length));
                }
              }}
              onPointerUp={() => setIsPointerDown(false)}
              onPointerLeave={() => setIsPointerDown(false)}
              onTouchStart={(e) => {
                setMaxTouchPoints((m) => Math.max(m, e.touches.length));
              }}
              className="grid touch-none grid-cols-6 gap-1.5 select-none"
            >
              {Array.from({ length: 24 }, (_, idx) => {
                const hit = touchedCells.has(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Touch grid zone ${idx + 1}`}
                    onPointerDown={() => handleCellHit(idx)}
                    onPointerEnter={() => {
                      if (isPointerDown) handleCellHit(idx);
                    }}
                    className={`h-8 cursor-crosshair rounded border text-[11px] font-mono transition-colors ${
                      hit
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-[var(--p-hairline)] bg-stone-raised text-ink-muted hover:border-ink-muted"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
              <button
                type="button"
                onClick={() => setTouchedCells(new Set())}
                className="inline-flex cursor-pointer items-center gap-1 text-ink-muted hover:text-ink-primary"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} /> Clear grid
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "touch_dead_zones",
                      label: "Touchscreen Digitizer Grid",
                      category: "display",
                      metricKey: "touch_dead_zones",
                      measuredValue: `${touchedCells.size}/24 verified responsive`,
                      status: "PASSED",
                      isInferred: false,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] px-2.5 font-medium text-ink-primary hover:bg-stone-raised"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--p-positive)]" strokeWidth={1.5} /> Touch works
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "touch_dead_zones",
                      label: "Touchscreen Digitizer Grid",
                      category: "display",
                      metricKey: "touch_dead_zones",
                      measuredValue: `Dead zone or ghost touch (${touchedCells.size}/24 hit)`,
                      status: "FAILED",
                      isInferred: false,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-red-700/25 px-2.5 font-medium text-[var(--p-danger)] hover:bg-red-500/10"
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Dead strip / ghost touch
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. Display Color & Burn-in Plate Check */}
        {visibleProbes.includes("display") && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2 w-2 rounded-full ${statusDotClass(getStatusFor("display_visual_check")?.status)}`}
                />
                <Monitor className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="text-[14px] font-medium text-ink-primary">
                  Display Dead-Pixel &amp; Uniformity Plates
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPlateIdx(0)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--p-hairline)] bg-stone-raised px-3 text-[12px] font-medium text-ink-primary hover:bg-stone-surface"
              >
                Launch full-screen plates
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-ink-muted">Did white/R/G/B screens show lines, tint, or dead spots?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "display_visual_check",
                      label: "Display Pixel & Line Inspection",
                      category: "display",
                      metricKey: "display_visual_check",
                      measuredValue: "Uniform output confirmed",
                      status: "PASSED",
                      isInferred: false,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] px-2.5 font-medium text-ink-primary hover:bg-stone-raised"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--p-positive)]" strokeWidth={1.5} /> Clean screen
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "display_visual_check",
                      label: "Display Pixel & Line Inspection",
                      category: "display",
                      metricKey: "display_visual_check",
                      measuredValue: "Lines, flicker, or dead pixels observed",
                      status: "FAILED",
                      isInferred: false,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-red-700/25 px-2.5 font-medium text-[var(--p-danger)] hover:bg-red-500/10"
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Lines / defects seen
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. Speaker & Earpiece Channel Test */}
        {visibleProbes.includes("speaker") && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2 w-2 rounded-full ${statusDotClass(getStatusFor("speaker_audio_test")?.status)}`}
                />
                <Volume2 className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="text-[14px] font-medium text-ink-primary">
                  Speaker &amp; Earpiece Sweep
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => playSpeakerTone(-1, "left")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] bg-stone-raised px-2.5 font-mono text-[12px] text-ink-primary hover:bg-stone-surface"
                >
                  <Play className="h-3 w-3" strokeWidth={1.5} />
                  {playingChannel === "left" ? "Playing..." : "Left / Top"}
                </button>
                <button
                  type="button"
                  onClick={() => playSpeakerTone(1, "right")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] bg-stone-raised px-2.5 font-mono text-[12px] text-ink-primary hover:bg-stone-surface"
                >
                  <Play className="h-3 w-3" strokeWidth={1.5} />
                  {playingChannel === "right" ? "Playing..." : "Right / Bottom"}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-ink-muted">Verify volume balance &amp; absence of crackling</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "speaker_audio_test",
                      label: "Speaker Tone Output",
                      category: "audio",
                      metricKey: "speaker_audio_test",
                      measuredValue: "Both channels clear",
                      status: "PASSED",
                      isInferred: false,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] px-2.5 font-medium text-ink-primary hover:bg-stone-raised"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--p-positive)]" strokeWidth={1.5} /> Clear audio
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "speaker_audio_test",
                      label: "Speaker Tone Output",
                      category: "audio",
                      metricKey: "speaker_audio_test",
                      measuredValue: "Muffled, crackling, or one channel silent",
                      status: "FAILED",
                      isInferred: false,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-red-700/25 px-2.5 font-medium text-[var(--p-danger)] hover:bg-red-500/10"
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Crackling / silent
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. Live Microphone Waveform Capture */}
        {visibleProbes.includes("mic") && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2 w-2 rounded-full ${statusDotClass(getStatusFor("mic_capture_test")?.status)}`}
                />
                <Mic className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="text-[14px] font-medium text-ink-primary">
                  Microphone Capture Check (3s)
                </span>
              </div>
              <button
                type="button"
                disabled={micActive}
                onClick={startMicCheck}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--p-hairline)] bg-stone-raised px-3 text-[12px] font-medium text-ink-primary hover:bg-stone-surface disabled:opacity-60"
              >
                {micActive ? "Listening... speak now" : "Record 3s voice sample"}
              </button>
            </div>

            {micPeakDb !== null && (
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-stone-surface">
                  <div
                    style={{ width: `${Math.min(100, Math.max(4, micPeakDb))}%` }}
                    className="h-full bg-accent transition-[width] duration-75"
                  />
                </div>
                <p className="tabular font-mono text-[11px] text-ink-muted">
                  Live signal excursion: {micPeakDb}%
                </p>
              </div>
            )}

            {micUrl && (
              <div className="flex items-center gap-3 pt-1">
                <audio src={micUrl} controls className="h-8 w-full max-w-xs" />
              </div>
            )}
            {micError && <p className="font-mono text-[12px] text-[var(--p-warning)]">{micError}</p>}
          </div>
        )}

        {/* 6. Camera Optics Preview */}
        {visibleProbes.includes("camera") && (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2 w-2 rounded-full ${statusDotClass(getStatusFor("camera_preview_test")?.status)}`}
                />
                <Camera className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="text-[14px] font-medium text-ink-primary">
                  Rear &amp; Front Camera Optics
                </span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleCamera("environment")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] bg-stone-raised px-2.5 text-[12px] font-medium text-ink-primary hover:bg-stone-surface"
                >
                  {cameraActive && cameraFacing === "environment" ? (
                    <>
                      <Square className="h-3 w-3" strokeWidth={1.5} /> Stop Rear
                    </>
                  ) : (
                    "Test Rear"
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleCamera("user")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[var(--p-hairline)] bg-stone-raised px-2.5 text-[12px] font-medium text-ink-primary hover:bg-stone-surface"
                >
                  {cameraActive && cameraFacing === "user" ? (
                    <>
                      <Square className="h-3 w-3" strokeWidth={1.5} /> Stop Front
                    </>
                  ) : (
                    "Test Front"
                  )}
                </button>
              </div>
            </div>

            {cameraActive && (
              <div className="overflow-hidden rounded-md border border-[var(--p-hairline)] bg-black">
                <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full object-cover" />
              </div>
            )}
            {cameraRes && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="tabular font-mono text-ink-muted">Stream active: {cameraRes}</span>
                <button
                  type="button"
                  onClick={() =>
                    onRecordMeasurement({
                      id: "camera_preview_test",
                      label: "Camera Focus / Viewfinder",
                      category: "camera",
                      metricKey: "camera_preview_test",
                      measuredValue: "User reported black feed, haze, or blurry OIS",
                      status: "FAILED",
                      isInferred: false,
                    })
                  }
                  className="cursor-pointer font-medium text-[var(--p-danger)] hover:underline"
                >
                  Mark lens blurry / black
                </button>
              </div>
            )}
            {cameraError && (
              <p className="font-mono text-[12px] text-[var(--p-warning)]">{cameraError}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
