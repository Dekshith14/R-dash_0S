import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="border-t border-[var(--p-hairline)] bg-stone-surface">
      <div className="mx-auto max-w-[1280px] px-6 py-12 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <p className="text-[16px] font-medium text-ink-primary">RepairWise</p>
            <p className="text-[14px] leading-relaxed text-ink-secondary">
              Evidence-based smartphone diagnostics, transparent Indian repair pricing in INR, and
              model-verified replacement parts.
            </p>
          </div>

          <div>
            <h3 className="text-[13px] font-medium text-ink-primary">Diagnostics</h3>
            <ul className="mt-3 space-y-2 text-[14px] text-ink-secondary">
              <li><Link to="/diagnose" className="hover:text-ink-primary">Diagnose my phone</Link></li>
              <li><Link to="/diagnostic-centre" className="hover:text-ink-primary">Diagnostic centre</Link></li>
              <li><Link to="/history" className="hover:text-ink-primary">Diagnostic history</Link></li>
              <li><Link to="/devices" className="hover:text-ink-primary">Device explorer</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-medium text-ink-primary">Repair intelligence</h3>
            <ul className="mt-3 space-y-2 text-[14px] text-ink-secondary">
              <li><Link to="/guides" className="hover:text-ink-primary">Repair guides</Link></li>
              <li><Link to="/cost-checker" className="hover:text-ink-primary">Check my repair quote</Link></li>
              <li><Link to="/parts" className="hover:text-ink-primary">Spare parts directory</Link></li>
              <li><Link to="/my-devices" className="hover:text-ink-primary">My devices</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-medium text-ink-primary">Safety &amp; attribution</h3>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-secondary">
              Never attempt DIY service on swollen or punctured lithium-ion cells. Android
              companion builds on open-source abCheck (Apache 2.0).
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--p-hairline)] pt-6 text-[13px] text-ink-muted sm:flex-row sm:items-center">
          <p>RepairWise Web &amp; RepairWise Diagnostics</p>
          <p className="font-mono text-[12px]">Stone &amp; Blueprint · Verified Reference Catalog</p>
        </div>
      </div>
    </footer>
  );
}
