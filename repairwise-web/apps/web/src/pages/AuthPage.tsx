import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";

export function AuthPage() {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [preferredMode, setPreferredMode] = useState<"beginner" | "diy">("beginner");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === "login") {
        await login(email, password);
      } else {
        await register({ email, password, fullName, preferredMode });
      }
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[440px] px-6 py-16">
      <Card className="space-y-6">
        <div className="grid grid-cols-2 rounded-lg border border-[var(--p-hairline)] bg-stone-surface p-1">
          <button
            type="button"
            onClick={() => setTab("login")}
            className={`cursor-pointer rounded-md py-2 text-[13px] font-medium transition-colors ${
              tab === "login"
                ? "bg-stone-raised text-ink-primary shadow-sm"
                : "text-ink-muted hover:text-ink-primary"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setTab("register")}
            className={`cursor-pointer rounded-md py-2 text-[13px] font-medium transition-colors ${
              tab === "register"
                ? "bg-stone-raised text-ink-primary shadow-sm"
                : "text-ink-muted hover:text-ink-primary"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === "register" && (
            <>
              <div>
                <label className="block text-[13px] font-medium text-ink-primary">Full name</label>
                <input
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-ink-primary">
                  Preferred mode
                </label>
                <select
                  value={preferredMode}
                  onChange={(e) => setPreferredMode(e.target.value as "beginner" | "diy")}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
                >
                  <option value="beginner">Beginner mode (plain language)</option>
                  <option value="diy">DIY mode (technical specs &amp; tools)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-[13px] font-medium text-ink-primary">Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-ink-primary">Password</label>
            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--p-hairline)] bg-stone-raised px-3 text-[14px] text-ink-primary"
            />
          </div>

          {error && <p className="text-[13px] text-[var(--p-danger)]">{error}</p>}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting
              ? "Please wait..."
              : tab === "login"
                ? "Sign in"
                : "Create RepairWise account"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
