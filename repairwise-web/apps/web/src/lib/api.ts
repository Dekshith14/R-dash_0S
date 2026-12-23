const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api/v1";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, payload.error || `Request failed (${res.status})`);
  }
  return payload as T;
}

export interface BrandSummary {
  id: string;
  name: string;
  slug: string;
  country?: string | null;
  isPopular: boolean;
  _count?: { devices: number };
}

export interface DiagnosticSymptomSummary {
  id: string;
  name: string;
  slug: string;
  summary: string;
  safetyAlert?: string | null;
  category?: { name: string; slug: string };
}

export interface HealthStatus {
  service: string;
  status: string;
  version: string;
  database: "connected" | "disconnected";
}
