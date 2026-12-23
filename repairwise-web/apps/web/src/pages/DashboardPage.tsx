import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { History, LogOut, Smartphone, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useMode } from "../context/ModeContext";
import { apiFetch } from "../lib/api";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";

interface DiagnosticSessionSummary {
  id: string;
  status: string;
  mode: string;
  overallConfidence: string;
  createdAt: string;
  symptom?: { name: string } | null;
  deviceModel?: { name: string; brand: { name: string } } | null;
}

interface SavedDeviceItem {
  id: string;
  deviceModel: { id: string; name: string; slug: string; modelNumber: string; brand: { name: string } };
}

export function DashboardPage() {
  const { user, token, logout } = useAuth();
  const { mode, setMode } = useMode();
  const [sessions, setSessions] = useState<DiagnosticSessionSummary[]>([]);
  const [savedDevices, setSavedDevices] = useState<SavedDeviceItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    Promise.all([
      apiFetch<{ sessions: DiagnosticSessionSummary[] }>("/diagnostics/sessions", { token }),
      apiFetch<{ savedDevices: SavedDeviceItem[] }>("/users/saved-devices", { token }),
    ])
      .then(([sRes, dRes]) => {
        setSessions(sRes.sessions);
        setSavedDevices(dRes.savedDevices);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  if (!user) {
    return (
      <div className="mx-auto max-w-[640px] px-6 py-16 text-center">
        <Card className="space-y-4 py-10">
          <UserCheck className="mx-auto h-8 w-8 text-accent" strokeWidth={1.5} />
          <h1 className="text-[24px] font-medium text-ink-primary">
            Sign in to view your dashboard
          </h1>
          <p className="text-[14px] text-ink-secondary">
            Access your saved smartphones, diagnostic history, Android telemetry reports, and
            quotations.
          </p>
          <Link
            to="/auth"
            className="inline-flex h-11 items-center rounded-lg bg-accent px-5 text-[14px] font-medium text-accent-ink hover:bg-accent-hover"
          >
            Sign in or create account
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-6 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--p-hairline)] pb-6">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink-primary">
            {user.fullName}
          </h1>
          <p className="mt-1 font-mono text-[13px] text-ink-muted">
            {user.email} · {user.role}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMode(mode === "beginner" ? "diy" : "beginner")}
          >
            Mode: {mode === "diy" ? "DIY" : "Beginner"}
          </Button>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4" strokeWidth={1.5} />
            Sign out
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[18px] font-medium text-ink-primary">
              <History className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
              Diagnostic history
            </h2>
            <Link to="/diagnose" className="text-[13px] font-medium text-accent hover:underline">
              New diagnosis
            </Link>
          </div>
          {loading ? (
            <p className="text-[14px] text-ink-muted">Loading sessions...</p>
          ) : sessions.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">No diagnostic sessions recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--p-hairline)]">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-3 text-[14px]">
                  <div>
                    <p className="font-medium text-ink-primary">
                      {s.symptom?.name || "General diagnostic session"}
                    </p>
                    <p className="font-mono text-[12px] text-ink-muted">
                      {new Date(s.createdAt).toLocaleDateString()} · {s.mode}
                    </p>
                  </div>
                  <Badge>{s.overallConfidence}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[18px] font-medium text-ink-primary">
              <Smartphone className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
              My devices
            </h2>
            <Link to="/devices" className="text-[13px] font-medium text-accent hover:underline">
              Browse devices
            </Link>
          </div>
          {savedDevices.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">
              Save any device from the Device Explorer to keep specs, parts, and repair guides handy.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--p-hairline)]">
              {savedDevices.map((d) => (
                <li key={d.id} className="flex items-center justify-between py-3 text-[14px]">
                  <div>
                    <Link
                      to={`/devices/${d.deviceModel.slug}`}
                      className="font-medium text-ink-primary hover:text-accent"
                    >
                      {d.deviceModel.brand.name} {d.deviceModel.name}
                    </Link>
                    <p className="font-mono text-[12px] text-ink-muted">
                      {d.deviceModel.modelNumber}
                    </p>
                  </div>
                  <Link
                    to={`/diagnose?device=${d.deviceModel.slug}`}
                    className="text-[13px] font-medium text-accent hover:underline"
                  >
                    Diagnose
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
