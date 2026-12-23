import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ShieldAlert } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useMode } from "../context/ModeContext";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";

interface RepairGuideItem {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  estimatedMinutes?: number | null;
  problemDescription: string;
  deviceModel?: { name: string; brand: { name: string } } | null;
}

export function GuidesPage() {
  const { mode } = useMode();
  const [guides, setGuides] = useState<RepairGuideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ guides: RepairGuideItem[] }>("/repairs/guides")
      .then((res) => setGuides(res.guides))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-6 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--p-hairline)] pb-6">
        <div>
          <h1 className="text-[32px] font-medium tracking-[-0.02em] text-ink-primary">
            Repair Guides
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Safety-gated procedures, tools, and post-repair checks ({mode === "diy" ? "DIY mode" : "Beginner mode"}).
          </p>
        </div>
        <Badge variant="brand">Verified procedures</Badge>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-700/25 bg-amber-500/10 p-5 text-[14px] text-ink-primary">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--p-warning)]" strokeWidth={1.5} />
        <p>
          <strong>Lithium-ion &amp; ESD safety:</strong> Never pry a swollen battery, disconnect
          the battery flex before servicing display or board connectors, and defer board
          micro-soldering to a specialist.
        </p>
      </div>

      {error && <Card className="text-[14px] text-[var(--p-warning)]">{error}</Card>}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-44 bg-stone-surface/60" />
          ))}
        </div>
      ) : guides.length === 0 && !error ? (
        <Card className="space-y-2 py-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-ink-muted" strokeWidth={1.5} />
          <h2 className="text-[18px] font-medium text-ink-primary">No published guides</h2>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((g) => (
            <Card key={g.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={g.difficulty === "PROFESSIONAL_ONLY" ? "danger" : "neutral"}>
                    {g.difficulty}
                  </Badge>
                  {g.estimatedMinutes && (
                    <span className="tabular font-mono text-[12px] text-ink-muted">
                      {g.estimatedMinutes} min
                    </span>
                  )}
                </div>
                <h2 className="text-[17px] font-medium leading-[1.35] text-ink-primary">
                  {g.title}
                </h2>
                <p className="text-[14px] leading-[1.55] text-ink-secondary">
                  {g.problemDescription}
                </p>
              </div>
              <Link
                to={`/guides/${g.slug}`}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
              >
                Open procedure <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
