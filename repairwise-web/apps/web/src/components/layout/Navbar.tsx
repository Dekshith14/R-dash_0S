import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useMode } from "../../context/ModeContext";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../lib/utils";

const NAV_ITEMS = [
  { to: "/diagnose", label: "Check Phone" },
  { to: "/devices", label: "Devices" },
  { to: "/diagnostic-centre", label: "Hardware Lab" },
  { to: "/guides", label: "Fix Guides" },
  { to: "/cost-checker", label: "Quotes" },
  { to: "/parts", label: "Parts" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { mode, setMode } = useMode();
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[var(--p-hairline)] bg-stone-card">
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-[17px] font-medium tracking-tight text-ink-primary">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-ink-primary"
          >
            <rect x="4" y="2" width="16" height="20" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
            <rect x="8" y="6" width="8" height="7" rx="1" stroke="#2456d6" strokeWidth="1.75" />
            <path d="M9 17h6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
          <span>RepairWise</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-2 text-[14px] font-medium transition-colors duration-150",
                  isActive
                    ? "bg-stone-surface text-ink-primary"
                    : "text-ink-secondary hover:text-ink-primary",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <div
            role="group"
            aria-label="Experience mode"
            className="hidden items-center rounded-lg border border-[var(--p-hairline)] bg-stone-card p-0.5 sm:inline-flex"
          >
            <button
              type="button"
              onClick={() => setMode("beginner")}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors",
                mode === "beginner"
                  ? "bg-stone-raised text-ink-primary shadow-sm"
                  : "text-ink-muted hover:text-ink-primary",
              )}
            >
              Beginner
            </button>
            <button
              type="button"
              onClick={() => setMode("diy")}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors",
                mode === "diy"
                  ? "bg-stone-raised text-ink-primary shadow-sm"
                  : "text-ink-muted hover:text-ink-primary",
              )}
            >
              DIY
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Switch color theme"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--p-hairline)] bg-stone-card text-ink-secondary transition-colors hover:text-ink-primary"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>

          {user ? (
            <div className="hidden items-center gap-3 sm:flex">
              {user.role === "ADMIN" && (
                <Link
                  to="/admin"
                  className="text-[13px] font-medium text-ink-secondary hover:text-ink-primary"
                >
                  Admin
                </Link>
              )}
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                {user.fullName.split(" ")[0]}
              </Link>
            </div>
          ) : (
            <div className="hidden items-center gap-4 sm:flex">
              <Link
                to="/auth"
                className="text-[14px] font-medium text-ink-secondary hover:text-ink-primary"
              >
                Sign in
              </Link>
              <Link
                to="/diagnose"
                className="inline-flex h-9 items-center rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                Start check
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={open}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--p-hairline)] bg-stone-card text-ink-primary lg:hidden"
          >
            {open ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Menu className="h-4 w-4" strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-b border-[var(--p-hairline)] bg-stone-ground px-6 py-4 lg:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex h-11 items-center rounded-lg px-3 text-[15px] font-medium",
                    isActive ? "bg-stone-surface text-ink-primary" : "text-ink-secondary",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-3 flex items-center justify-between border-t border-[var(--p-hairline)] pt-3">
              <button
                type="button"
                onClick={() => setMode(mode === "beginner" ? "diy" : "beginner")}
                className="rounded-lg border border-[var(--p-hairline)] bg-stone-card px-3 py-2 text-[13px] font-medium"
              >
                Mode: {mode === "diy" ? "DIY" : "Beginner"}
              </button>
              <Link
                to={user ? "/dashboard" : "/auth"}
                onClick={() => setOpen(false)}
                className="rounded-lg bg-accent px-4 py-2 text-[13px] font-medium text-accent-ink"
              >
                {user ? "Dashboard" : "Sign in"}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
