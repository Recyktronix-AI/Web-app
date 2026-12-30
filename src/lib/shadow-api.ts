/**
 * Klient HTTP dla realnego backendu SHADOW.
 *  - "/api/..."        -> SHADOW core (:8787) — w produkcji Caddy, w dev Vite proxy
 *  - "/mining-api/..." -> SHADOW MINING (:8788) — w produkcji Caddy (bez prefiksu), w dev Vite proxy
 * Nigdy nie przechowuje sekretów innych niż token sesji użytkownika.
 */

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message?: string) {
    super(message || defaultMessage(status, code));
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function defaultMessage(status: number, code: string): string {
  if (code === "network") return "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.";
  if (code === "timeout") return "Serwer nie odpowiedział na czas. Spróbuj ponownie.";
  if (code === "unauthorized" || status === 401) return "Sesja wygasła — zaloguj się ponownie.";
  if (code === "email_not_verified") return "Najpierw potwierdź adres e-mail kodem.";
  if (code === "invalid_credentials") return "Nieprawidłowy e-mail lub hasło.";
  if (code === "invalid_code") return "Nieprawidłowy lub wygasły kod.";
  if (status === 404) return "Nie znaleziono zasobu w API.";
  if (status === 429) return "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.";
  if (status >= 500) return `Serwer zwrócił błąd (HTTP ${status}). Spróbuj ponownie za chwilę.`;
  return `Błąd API (${code || "HTTP " + status}).`;
}

const TOKEN_KEY = "recy_shadow_token_v1";
let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

try {
  authToken = localStorage.getItem(TOKEN_KEY);
} catch {
  /* brak dostępu do localStorage */
}

export function getApiToken(): string | null {
  return authToken;
}

export function setApiToken(token: string | null): void {
  authToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

type Base = "core" | "mining";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function urlFor(base: Base, path: string): string {
  if (base === "mining") return `/mining-api${path}`;
  return path;
}

async function request<T>(base: Base, path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, timeoutMs = 25000, signal } = opts;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && base === "core" && authToken) headers.Authorization = `Bearer ${authToken}`;

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(urlFor(base, path), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    if (controller.signal.aborted) throw new ApiError(0, "timeout");
    throw new ApiError(0, "network");
  } finally {
    window.clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }

  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; message?: string };
    const code = d.error || `http_${res.status}`;
    if (res.status === 401 && auth && base === "core") unauthorizedHandler?.();
    throw new ApiError(res.status, code, d.message);
  }

  if (data && typeof data === "object" && (data as { ok?: unknown }).ok === false) {
    const d = data as { error?: string; message?: string };
    const code = d.error || "error";
    if (code === "unauthorized") unauthorizedHandler?.();
    throw new ApiError(res.status, code, d.message);
  }

  if (data === null) {
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/json")) throw new ApiError(res.status, "bad_gateway", "Serwer zwrócił nieoczekiwaną odpowiedź.");
  }
  return data as T;
}

/* ------------------------------------------------------------------ typy */

export interface AuthUser {
  user_id: number;
  name: string;
  email: string;
  verified?: boolean;
  role?: string;
  is_admin?: boolean;
  is_owner?: boolean;
}

export interface SessionResponse extends AuthUser {
  ok: boolean;
  token: string;
}

export interface ChatResponse {
  ok: boolean;
  reply: string;
  tools_used?: string[] | null;
  domain?: string | null;
  mode?: string | null;
  persona?: string | null;
  incognito?: boolean;
  actions?: unknown;
  audio_base64?: string | null;
  audio_mime?: string | null;
  elapsed_sec?: number;
  used_fallback?: boolean;
  session_id?: string | null;
}

export interface HistoryMessage {
  role?: string;
  content?: string;
  text?: string;
  message?: string;
  ts?: number | string;
  created_at?: number | string;
  [key: string]: unknown;
}

export interface DecisionRow {
  id: string;
  user_id?: number;
  akcja?: string;
  cel?: string;
  propozycja?: string;
  uzasadnienie?: string;
  ryzyko?: string;
  status?: string;
  created_at?: number;
  decided_at?: number | null;
  decided_by?: string | null;
}

export interface DecisionsResponse {
  ok: boolean;
  decisions: DecisionRow[];
  autonomy?: unknown;
  stats?: Record<string, unknown> | null;
}

export interface MemoryItem {
  id: string;
  text: string;
  category?: string;
  source?: string;
}

export interface AutomationItem {
  id: number;
  text: string;
  due_at: string;
  recur: string | null;
  recur_spec: string | null;
  action: string;
  active: boolean;
}

export interface CoreModule {
  id: string;
  name: string;
  desc: string;
  locked?: boolean;
  plan?: string;
}

export interface LicenseInfo {
  plan?: string;
  modules?: string[];
  [key: string]: unknown;
}

export interface IntegrationStatus {
  ok: boolean;
  detail: string;
}

export interface ProfileData {
  name?: string;
  email?: string;
  phone?: string;
  uid?: number | string;
  [key: string]: unknown;
}

export interface HealthResponse {
  ok: boolean;
  service?: string;
  uptime_sec?: number;
  uptime?: string;
  started_at?: string;
}

export interface PillarStatus {
  status: "ok" | "off" | "warn" | "error" | "unknown" | string;
  detail?: string;
}

export interface ActivityItem {
  ts?: number;
  kind?: string;
  title?: string;
  detail?: string;
  status?: string;
}

/* mining */

export interface MiningWorker {
  id: number;
  name: string;
  status: string;
  temp: number;
  fans: number;
  watts: number;
  hashrate: number;
  uptime: number;
  last_seen: number;
}

export interface MiningProfit {
  hashrate: number;
  watts: number;
  cost_per_hour: number;
  revenue_per_hour: number;
  net_per_day: number;
}

export interface MiningCoin {
  symbol?: string;
  name?: string;
  price_usd?: number;
  [key: string]: unknown;
}

export interface MiningAlert {
  level: string;
  msg: string;
}

export interface MiningReportRow {
  day: string;
  profit: number;
  costs: number;
  hashrate_avg: number;
  workers_online: number;
}

/* ------------------------------------------------------------- endpointy */

export const api = {
  health: () => request<HealthResponse>("core", "/api/health", { auth: false, timeoutMs: 10000 }),

  /* konto */
  register: (name: string, email: string, password: string) =>
    request<{ ok: boolean } & Record<string, unknown>>("core", "/api/apk/register", {
      method: "POST",
      auth: false,
      body: { name, email, password },
    }),
  verifyRegister: (email: string, code: string) =>
    request<SessionResponse>("core", "/api/apk/register/verify", {
      method: "POST",
      auth: false,
      body: { email, code },
    }),
  resendCode: (email: string) =>
    request<{ ok: boolean }>("core", "/api/apk/register/resend", {
      method: "POST",
      auth: false,
      body: { email },
    }),
  login: (email: string, password: string) =>
    request<SessionResponse>("core", "/api/apk/login", {
      method: "POST",
      auth: false,
      body: { email, password },
    }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean }>("core", "/api/apk/password/forgot", {
      method: "POST",
      auth: false,
      body: { email },
    }),
  resetPassword: (email: string, code: string, newPassword: string) =>
    request<SessionResponse>("core", "/api/apk/password/reset", {
      method: "POST",
      auth: false,
      body: { email, code, new_password: newPassword },
    }),
  changePassword: (oldPassword: string, newPassword: string) =>
    request<{ ok: boolean }>("core", "/api/apk/password/change", {
      method: "POST",
      body: { old_password: oldPassword, new_password: newPassword },
    }),
  getProfile: () => request<{ ok: boolean; profile: ProfileData }>("core", "/api/apk/profile"),
  saveProfile: (patch: { name?: string; email?: string; phone?: string }) =>
    request<{ ok: boolean }>("core", "/api/apk/profile", { method: "POST", body: patch }),
  getLicense: () => request<{ ok: boolean; license: LicenseInfo }>("core", "/api/apk/license"),

  /* system */
  getModules: () =>
    request<{ ok: boolean; modules: CoreModule[]; license: LicenseInfo }>("core", "/api/modules"),
  getStatus: () =>
    request<{ ok: boolean; ready?: boolean; providers?: Record<string, { keys?: number; model?: string }> }>(
      "core",
      "/api/status",
    ),
  pillarStatus: (signal?: AbortSignal) =>
    request<{ ok: boolean; pillars: Record<string, PillarStatus> }>("core", "/api/pillars/status", { signal }),
  activity: (signal?: AbortSignal) =>
    request<{ ok: boolean; items: ActivityItem[] }>("core", "/api/activity", { signal }),
  getIntegrations: () =>
    request<{ ok: boolean; integrations: Record<string, IntegrationStatus> }>("core", "/api/integrations"),
  getTools: () =>
    request<{ ok: boolean; count: number; tools: { name: string; description: string }[] }>("core", "/api/tools"),

  /* czat */
  chat: (
    payload: {
      text: string;
      mode?: string;
      lang?: string;
      incognito?: boolean;
      client?: "web" | "android";
      session_id?: string;
    },
    signal?: AbortSignal,
  ) => request<ChatResponse>("core", "/api/chat", { method: "POST", body: payload, timeoutMs: 180000, signal }),
  chatHistory: (signal?: AbortSignal) =>
    request<{ ok: boolean; messages: HistoryMessage[] }>("core", "/api/chat/history", { signal }),
  translate: (text: string, to: string) =>
    request<{ ok: boolean; translation: string }>("core", "/api/translate", {
      method: "POST",
      body: { text, to },
      timeoutMs: 60000,
    }),

  /* decyzje */
  getDecisions: (status?: string, signal?: AbortSignal) =>
    request<DecisionsResponse>(
      "core",
      `/api/apk/decisions${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      { signal },
    ),
  decide: (id: string, approve: boolean) =>
    request<{ ok: boolean }>("core", `/api/apk/decisions/${encodeURIComponent(id)}/decide`, {
      method: "POST",
      body: { approve },
    }),

  /* pamięć */
  getMemory: (signal?: AbortSignal) =>
    request<{ ok: boolean; items: MemoryItem[] }>("core", "/api/apk/memory", { signal }),
  deleteMemory: (id: string) =>
    request<{ ok: boolean }>("core", `/api/apk/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  /* automatyzacje */
  getAutomations: (signal?: AbortSignal) =>
    request<{ ok: boolean; items: AutomationItem[] }>("core", "/api/apk/automations", { signal }),
  createAutomation: (payload: {
    text: string;
    due_at?: string;
    recur?: string;
    recur_spec?: string;
    action?: string;
  }) => request<{ ok: boolean } & Record<string, unknown>>("core", "/api/apk/automations", { method: "POST", body: payload }),
  toggleAutomation: (id: number, active: boolean) =>
    request<{ ok: boolean }>("core", `/api/apk/automations/${id}/toggle`, { method: "POST", body: { active } }),
  deleteAutomation: (id: number) =>
    request<{ ok: boolean }>("core", `/api/apk/automations/${id}`, { method: "DELETE" }),

  /* ustawienia / portfel / hades */
  getSettings: () => request<{ ok: boolean; settings: Record<string, unknown> }>("core", "/api/apk/settings"),
  saveSettings: (patch: Record<string, unknown>) =>
    request<{ ok: boolean; settings: Record<string, unknown> }>("core", "/api/apk/settings", { method: "POST", body: patch }),
  getWallet: () => request<Record<string, unknown>>("core", "/api/apk/wallet"),

  /* mining (:8788 przez /mining-api) */
  miningWorkers: (signal?: AbortSignal) => request<MiningWorker[]>("mining", "/api/workers", { auth: false, signal }),
  miningProfit: (signal?: AbortSignal) => request<MiningProfit>("mining", "/api/profit", { auth: false, signal }),
  miningCoins: (signal?: AbortSignal) => request<MiningCoin[]>("mining", "/api/coins", { auth: false, signal }),
  miningAlerts: (signal?: AbortSignal) => request<MiningAlert[]>("mining", "/api/alerts", { auth: false, signal }),
  miningReports: (period: "day" | "week" | "month", signal?: AbortSignal) =>
    request<MiningReportRow[]>("mining", `/api/reports?period=${period}`, { auth: false, signal }),
  miningDailyReport: () =>
    request<{ ok: boolean; day?: string }>("mining", "/api/report/daily", { method: "POST", auth: false }),

  /* voice */
  voiceSessionStart: () =>
    request<{ ok: boolean; session_active: boolean; recording?: boolean; text?: string; audio?: string; mime?: string }>(
      "core",
      "/api/voice/session/start",
      { method: "POST", body: {} },
    ),
  voiceSessionStop: () =>
    request<{ ok: boolean; session_active: boolean; text?: string; audio?: string; mime?: string }>(
      "core",
      "/api/voice/session/stop",
      { method: "POST", body: {} },
    ),
  voiceRecToggle: (enabled: boolean) =>
    request<{ ok: boolean; enabled: boolean }>("core", "/api/voice/rec/toggle", {
      method: "POST",
      body: { enabled },
    }),
  voiceStatus: () =>
    request<{ ok: boolean; active: boolean; rec_enabled: boolean; greeting_count: number; farewell_count: number }>(
      "core",
      "/api/voice/status",
    ),
};

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.name === "AbortError") return "Przerwano żądanie.";
  return "Wystąpił nieoczekiwany błąd.";
}
