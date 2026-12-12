import type {
  ApiErrorBody, Crop, Dashboard, DetectResult, Health, Me, NotificationItem, ProfileUpdate, TokenResponse, Weather,
} from "@/types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Field-level messages from 422 responses, keyed by field name. */
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const out: Record<string, string> = {};
    for (const d of this.details as { field?: string; message?: string }[]) {
      if (d.field && d.message && !out[d.field]) out[d.field] = d.message.replace(/^Value error, /, "");
    }
    return out;
  }
}

type TokenProvider = () => string | null;
let getToken: TokenProvider = () => null;
let onUnauthorized: (() => void) | null = null;

/** Wired by AuthProvider: every request carries the JWT; a 401 on an authed call signs the user out. */
export function configureApiAuth(tokenFn: TokenProvider, unauthorizedFn: () => void) {
  getToken = tokenFn;
  onUnauthorized = unauthorizedFn;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
  auth?: boolean;
}

export async function apiFetch<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = 30_000, headers, auth = true, ...rest } = opts;
  const token = auth ? getToken() : null;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      signal: rest.signal ?? controller.signal,
      headers: {
        Accept: "application/json",
        ...(isForm || body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === "AbortError";
    throw new ApiError(
      0,
      aborted ? "timeout" : "network_error",
      aborted
        ? "The server took too long to respond. Please try again."
        : "Can't reach the AgriSmart server. Check your internet connection, or make sure the backend is running.",
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data as ApiErrorBody | null)?.error;
    const err = new ApiError(res.status, e?.code ?? "http_error", e?.message ?? `Request failed (${res.status})`, e?.details);
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw err;
  }
  return data as T;
}

export const api = {
  health: () => apiFetch<Health>("/api/health", { auth: false }),

  register: (b: { email: string; password: string; full_name: string; preferred_language: string }) =>
    apiFetch<TokenResponse>("/api/auth/register", { method: "POST", body: b, auth: false }),
  login: (b: { email: string; password: string }) =>
    apiFetch<TokenResponse>("/api/auth/login", { method: "POST", body: b, auth: false }),
  forgotPassword: (email: string) =>
    apiFetch<{ message: string }>("/api/auth/forgot-password", { method: "POST", body: { email }, auth: false }),
  resetPassword: (token: string, password: string) =>
    apiFetch<{ message: string }>("/api/auth/reset-password", { method: "POST", body: { token, password }, auth: false }),
  me: () => apiFetch<Me>("/api/auth/me"),
  updateMe: (b: ProfileUpdate) => apiFetch<Me>("/api/auth/me", { method: "PATCH", body: b }),

  dashboard: () => apiFetch<Dashboard>("/api/dashboard"),
  notifications: () => apiFetch<NotificationItem[]>("/api/notifications"),
  markRead: (id: string) => apiFetch<NotificationItem>(`/api/notifications/${id}/read`, { method: "POST" }),
  markAllRead: () => apiFetch<void>("/api/notifications/read-all", { method: "POST" }),

  crops: () => apiFetch<Crop[]>("/api/crops", { auth: false }),
  weather: (lat: number, lon: number) => apiFetch<Weather>(`/api/weather?lat=${lat}&lon=${lon}`),
  detect: (image: File, cropSlug: string) => {
    const fd = new FormData();
    fd.append("image", image);
    fd.append("crop_slug", cropSlug);
    return apiFetch<DetectResult>("/api/detect", { method: "POST", body: fd, timeoutMs: 60_000 });
  },
};
