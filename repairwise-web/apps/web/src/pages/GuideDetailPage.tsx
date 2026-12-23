import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, CheckCircle2, Clock, ShieldAlert, Wrench } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";

interface GuideDetail {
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
  steps: Array<{ id: string; stepNumber: number; title: string; instruction: string }>;
  tools: Array<{ id: string; name: string; specification?: string | null }>;
  precautions: Array<{ id: string; severity: string; title: string; details: string }>;
}

export function GuideDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, token } = useAuth();
  const [guide, setGuide] = useState<GuideDetail | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    apiFetch<{ guide: GuideDetail }>(`/repairs/guides/${slug}`)
      .then((res) => setGuide(res.guide))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleSave() {
    if (!guide || !token) return;
    await apiFetch("/users/saved-guides", {
      method: "POST",
      token,
      body: JSON.stringify({ repairGuideId: guide.id }),
    });
    setSavedMsg("Saved to dashboard.");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[960px] px-6 py-12">
        <Card className="h-52 bg-stone-surface/60" />
      </div>
    );
  }

  if (error || !guide) {
    return (
      <div className="mx-auto max-w-[960px] px-6 py-12">
        <Card className="space-y-3">
          <p className="text-[14px] text-[var(--p-danger)]">{error || "Repair guide not found."}</p>
          <Link to="/guides" className="text-[14px] font-medium text-accent hover:underline">
            Back to Repair Guides
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[960px] space-y-6 px-6 py-12">
      <Link
        to="/guides"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-ink-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> Back to guides
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--p-hairline)] pb-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Badge variant={guide.difficulty === "PROFESSIONAL_ONLY" ? "danger" : "brand"}>
              {guide.difficulty}
            </Badge>
            {guide.estimatedMinutes && (
              <span className="inline-flex items-center gap-1 font-mono text-[12px] text-ink-muted">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.5} /> {guide.estimatedMinutes} min
              </span>
            )}
          </div>
          <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink-primary">
            {guide.title}
          </h1>
          <p className="text-[16px] text-ink-secondary">{guide.problemDescription}</p>
        </div>

        {user && (
          <Button variant="outline" size="sm" onClick={handleSave}>
            <Bookmark className="h-4 w-4" strokeWidth={1.5} /> Save guide
          </Button>
        )}
      </div>

      {savedMsg && (
        <p className="flex items-center gap-1.5 text-[13px] text-[var(--p-positive)]">
          <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} /> {savedMsg}
        </p>
      )}

      {guide.precautions.map((p) => (
        <div
          key={p.id}
          className={`flex items-start gap-3 rounded-xl border p-5 text-[14px] ${
            p.severity === "CRITICAL_STOP"
              ? "border-red-700/30 bg-red-500/10 text-[var(--p-danger)]"
              : "border-amber-700/25 bg-amber-500/10 text-[var(--p-warning)]"
          }`}
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} />
          <div>
            <p className="font-medium text-ink-primary">{p.title}</p>
            <p className="mt-0.5 text-ink-secondary">{p.details}</p>
          </div>
        </div>
      ))}

      {guide.tools.length > 0 && (
        <Card className="space-y-3">
          <h2 className="flex items-center gap-2 text-[17px] font-medium text-ink-primary">
            <Wrench className="h-4 w-4 text-ink-muted" strokeWidth={1.5} /> Required tools
          </h2>
          <ul className="grid gap-2.5 text-[14px] sm:grid-cols-2">
            {guide.tools.map((t) => (
              <li
                key={t.id}
                className="rounded-lg border border-[var(--p-hairline)] bg-stone-raised p-3"
              >
                <p className="font-medium text-ink-primary">{t.name}</p>
                {t.specification && <p className="text-[12px] text-ink-muted">{t.specification}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-4">
        <h2 className="text-[18px] font-medium text-ink-primary">Step-by-step procedure</h2>
        <ol className="divide-y divide-[var(--p-hairline)]">
          {guide.steps.map((s) => (
            <li key={s.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
              <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--p-hairline)] bg-stone-raised font-mono text-[13px] font-medium text-ink-primary">
                {s.stepNumber}
              </span>
              <div>
                <h3 className="text-[15px] font-medium text-ink-primary">{s.title}</h3>
                <p className="mt-1 text-[14px] leading-[1.6] text-ink-secondary">{s.instruction}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      {(guide.commonMistakes || guide.postRepairCheck) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {guide.commonMistakes && (
            <Card className="space-y-1.5 text-[14px]">
              <h3 className="font-medium text-ink-primary">Common mistakes to avoid</h3>
              <p className="text-ink-secondary">{guide.commonMistakes}</p>
            </Card>
          )}
          {guide.postRepairCheck && (
            <Card className="space-y-1.5 text-[14px]">
              <h3 className="font-medium text-ink-primary">Post-repair verification</h3>
              <p className="text-ink-secondary">{guide.postRepairCheck}</p>
            </Card>
          )}
        </div>
      )}

      {guide.sourceAttribution && (
        <p className="font-mono text-[12px] text-ink-muted">
          Source attribution: {guide.sourceAttribution}
        </p>
      )}
    </div>
  );
}
