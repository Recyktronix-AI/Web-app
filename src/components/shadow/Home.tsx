import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  Clock,
  Download,
  Layers,
  ListChecks,
  MessageCircle,
  Mic,
  PhoneOff,
  Pickaxe,
  Send,
  Settings2,
  Shield,
  Sparkles,
  TrendingUp,
  Wallet,
  Workflow,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ALL_PERSONAS,
  PILLARS,
  PILLAR_ACCENTS,
  PILLAR_ORDER,
  TECH_MODULES,
  getPillar,
} from "@/lib/shadow-domain";
import { api, errorMessage, type DecisionRow } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData } from "@/lib/hooks";
import { formatNumber, formatRelative, humanizeAction, riskLabel } from "@/lib/format";
import {
  Badge,
  Btn,
  EmptyState,
  Note,
  Panel,
  PanelHeader,
  PersonaAvatar,
  PillarIcon,
  Spinner,
} from "@/components/shadow/shared";
import { Sparkline, Waveform } from "@/components/shadow/visuals";
import { HeroTransformFx } from "@/components/shadow/HeroTransformFx";
import { MarketRatesCompact } from "@/components/shadow/MarketRates";
import { VisitorPanel } from "@/components/shadow/VisitorPanel";
import { MESSENGERS, explorerUrl, messengerUrl, userStorageKey, useUserPrefs } from "@/lib/user-prefs";
import { useApkInfo } from "@/lib/use-apk-info";
import { cn } from "@/lib/cn";

const PROVIDER_LABELS: Record<string, string> = {
  groq: "Groq",
  deepseek: "DeepSeek",
  gemini: "Gemini",
};

const MINING_SERIES = [0.9, 1.1, 1.0, 1.3, 1.5, 1.4, 1.8, 2.0, 1.9, 2.3, 2.6, 2.84];

const QUICK_COMMANDS = ["Status", "Raport dzienny", "Sprawdź marże", "Co nowego"];

const toMs = (v?: number | null) => (v ? (v > 1e12 ? v : v * 1000) : 0);

export function Home() {
  const { user, isLoggedIn, language, setLanguage } = useShadow();
  const apkInfo = useApkInfo();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const workers = useAsyncData((signal) => api.miningWorkers(signal), []);
  const status = useAsyncData(() => api.getStatus(), [isLoggedIn], isLoggedIn);
  const pending = useAsyncData(
    (signal) => api.getDecisions("pending", signal),
    [isLoggedIn],
    isLoggedIn,
  );
  const wallet = useAsyncData(() => api.getWallet(), [isLoggedIn], isLoggedIn);
  const allDecisions = useAsyncData(
    (signal) => api.getDecisions(undefined, signal),
    [isLoggedIn],
    isLoggedIn,
  );
  const miningAlerts = useAsyncData((signal) => api.miningAlerts(signal), []);
  const pillarsStatus = useAsyncData(
    (signal) => api.pillarStatus(signal),
    [isLoggedIn],
    isLoggedIn,
  );
  const activityFeed = useAsyncData(
    (signal) => api.activity(signal),
    [isLoggedIn],
    isLoggedIn,
  );
  const healthInfo = useAsyncData(() => api.health(), []);
  const userKey = userStorageKey(user);
  const prefs = useUserPrefs(userKey);

  const walletCoins = useMemo(() => {
    const raw = wallet.data as {
      symbols?: Record<string, { amount?: number; price_usd?: number; usd?: number }>;
    } | null;
    const sym = raw?.symbols;
    if (!sym || typeof sym !== "object") return [];
    return Object.entries(sym)
      .map(([symbol, c]) => ({
        symbol,
        amount: Number(c?.amount ?? 0),
        usd: Number(c?.usd ?? 0),
      }))
      .filter((c) => Number.isFinite(c.amount))
      .sort((a, b) => b.usd - a.usd);
  }, [wallet.data]);
  const walletRaw = wallet.data as { total_usd?: number } | null;
  const walletTotal = typeof walletRaw?.total_usd === "number" ? walletRaw.total_usd : null;

  const workersOnline = useMemo(() => {
    const list = workers.data;
    if (!Array.isArray(list)) return null;
    return list.filter((w) => String(w.status || "").toLowerCase() === "online").length;
  }, [workers.data]);

  const missionsStats = useMemo(() => {
    const rows = allDecisions.data?.decisions ?? [];
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const closed = new Set(["done", "completed", "rejected", "failed", "cancelled"]);
    const active = rows.filter((r) => !closed.has((r.status || "pending").toLowerCase())).length;
    const doneWeek = rows.filter((r) => {
      const s = (r.status || "").toLowerCase();
      return (s === "done" || s === "completed") && toMs(r.decided_at) >= weekAgo;
    }).length;
    return { active, doneWeek };
  }, [allDecisions.data]);

  const providers = useMemo(
    () => Object.entries(status.data?.providers ?? {}),
    [status.data],
  );

  const providersActive = useMemo(
    () =>
      providers.filter(([, raw]) => {
        const info = (raw ?? {}) as { keys?: number };
        return typeof info.keys === "number" ? info.keys > 0 : Boolean(raw);
      }).length,
    [providers],
  );

  const systemPercent = providers.length
    ? Math.round((providersActive / providers.length) * 100)
    : status.data?.ready
      ? 100
      : 0;

  const donutDash = 2 * Math.PI * 30;
  const donutOffset = donutDash * (1 - systemPercent / 100);

  const firstName = (user?.name || "").trim().split(/\s+/)[0] || "";

  const sendCommand = (text: string) => {
    if (!isLoggedIn) {
      toast.info("Zaloguj się, aby wysłać polecenie do SHADOW.");
      navigate({ to: "/auth" });
      return;
    }
    navigate({ to: "/chat", search: { q: text || undefined, mode: undefined } });
  };

  const ask = (e: FormEvent) => {
    e.preventDefault();
    sendCommand(prompt.trim());
  };

  const decide = async (row: DecisionRow, approve: boolean) => {
    setBusyId(row.id);
    try {
      await api.decide(row.id, approve);
      toast.success(approve ? "Decyzja zatwierdzona." : "Decyzja odrzucona.");
      pending.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const systemRows: { label: string; value: string; pct: number; warm?: boolean }[] = [
    {
      label: "Dostawcy",
      value: providers.length ? `${providersActive}/${providers.length}` : "—",
      pct: providers.length ? systemPercent : 0,
    },
    { label: "Filary", value: `${PILLAR_ORDER.length}/${PILLAR_ORDER.length}`, pct: 100 },
    { label: "Persony", value: `${ALL_PERSONAS.length}/${ALL_PERSONAS.length}`, pct: 100 },
    { label: "Moduły", value: `${TECH_MODULES.length}/${TECH_MODULES.length}`, pct: 100, warm: true },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      {/* ======================================================= LEWA KOLUMNA */}
      <div className="flex min-w-0 flex-col gap-4">
        {/* HERO / AKTYWACJA */}
        <Link
          to="/chat"
          className={cn("hud-hero block", isLoggedIn ? "hud-hero--user" : "hud-hero--guest")}
          data-testid={isLoggedIn ? "hero-logged" : "hero-guest"}
          aria-label="SHADOW AI — aktywacja. Otwórz czat"
        >
          {isLoggedIn && <HeroTransformFx />}
          <div className="hud-hero-content">
            <div className="hud-hero-title">
              {firstName ? `AKTYWACJA SHADOW AI, ${firstName.toUpperCase()}` : "AKTYWACJA SHADOW AI"}
            </div>
            <div className="hud-hero-sub">
              {isLoggedIn
                ? "Drobinki budują postać SHADOW · System gotowy do współpracy"
                : "Inicjalizacja systemu · Zaloguj się, aby przejść transformację"}
            </div>
            <div className="hud-hero-bar" aria-hidden="true">
              <span />
            </div>
          </div>
        </Link>

        {/* SZYBKIE POLECENIE */}
        <Panel className="panel-pad">
          <form onSubmit={ask} className="flex flex-col gap-2.5 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-[var(--border)] bg-[rgba(8,4,20,.65)] px-4 py-2.5 transition focus-within:border-[var(--border-strong)] focus-within:shadow-[0_0_0_3px_var(--glow-soft)]">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--primary-3)]" aria-hidden="true" />
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Wydaj polecenie SHADOW… np. „Sprawdź marże na miedzi”, „Przygotuj ofertę”"
                className="w-full min-w-0 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                aria-label="Szybkie polecenie do SHADOW"
              />
            </div>
            <Btn variant="primary" icon={<Send className="h-4 w-4" />}>
              Wyślij do czatu
            </Btn>
          </form>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => sendCommand(cmd)}
                className="rounded-full border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-3 py-1 text-[11.5px] font-semibold text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:bg-[var(--purple-bg)] hover:text-[var(--text)]"
              >
                {cmd}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-[var(--muted)]">
            {isLoggedIn
              ? "Routingiem zajmuje się backend SHADOW — wybierz tryb lub zostaw AUTO."
              : "Czat i pamięć wymagają konta. Bez logowania możesz przeglądać filary i persony."}
          </p>
        </Panel>

        {/* FILARY */}
        <Panel className="panel-pad">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="hud-section-head lg:w-[200px] lg:shrink-0 lg:mb-0">
              <span className="hud-section-icon">
                <Layers className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="hud-section-title">{PILLAR_ORDER.length} filarów SHADOW</div>
                <div className="hud-section-sub">Główne obszary działania systemu</div>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
              {PILLAR_ORDER.map((id) => {
                const accent = PILLAR_ACCENTS[id];
                const ps = pillarsStatus.data?.pillars?.[id]?.status;
                const dotCls =
                  ps === "ok"
                    ? "bg-emerald-400"
                    : ps === "warn"
                      ? "bg-amber-400"
                      : ps === "error"
                        ? "bg-red-400"
                        : "bg-zinc-500";
                return (
                  <Link
                    key={id}
                    to="/pillars/$pillarId"
                    params={{ pillarId: id }}
                    className="hud-tile relative"
                    style={{
                      borderColor: `${accent}66`,
                      background: `linear-gradient(180deg, ${accent}26, rgba(12,7,28,.86))`,
                    }}
                    title={`${PILLARS[id].name} — ${PILLARS[id].domain}${pillarsStatus.data?.pillars?.[id]?.detail ? ` · ${pillarsStatus.data.pillars[id].detail}` : ""}`}
                  >
                    {isLoggedIn ? (
                      <span
                        className={cn("absolute right-1.5 top-1.5 h-2 w-2 rounded-full", dotCls)}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="hud-tile-icon" style={{ color: accent }}>
                      <PillarIcon pillarId={id} className="h-7 w-7" />
                    </span>
                    <span className="hud-tile-label">{PILLARS[id].name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </Panel>

        {/* SYSTEM / AKTYWNE AGENTY / INFRASTRUKTURA / MISJE */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {/* SYSTEM */}
          <Panel className="panel-pad flex flex-col gap-3">
            <div className="hud-section-head">
              <span className="hud-section-icon">
                <Activity className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="hud-section-title">System</div>
                <div className="hud-section-sub">Status i wydajność</div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative h-[92px] w-[92px] shrink-0">
                <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="40" cy="40" r="30" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="7" />
                  <circle
                    cx="40"
                    cy="40"
                    r="30"
                    fill="none"
                    stroke="url(#hud-donut)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={donutDash}
                    strokeDashoffset={donutOffset}
                    style={{ filter: "drop-shadow(0 0 6px rgba(168,85,247,.8))" }}
                  />
                  <defs>
                    <linearGradient id="hud-donut" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="55%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#f0abfc" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 grid place-items-center text-center">
                  <div>
                    <div className="font-display text-[19px] font-extrabold leading-none text-[var(--text)]">
                      {systemPercent}%
                    </div>
                    <div
                      className="mt-0.5 font-display text-[8px] font-bold tracking-[0.12em]"
                      style={{ color: systemPercent >= 100 ? "var(--green)" : "var(--amber)" }}
                    >
                      {systemPercent >= 100 ? "OPTIMAL" : status.data ? "STAN" : "—"}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {systemRows.map((r) => (
                  <div key={r.label} className="hud-stat-row">
                    <span className="label">{r.label}</span>
                    <span className={cn("hud-bar flex-1", r.warm && "warm")}>
                      <span style={{ width: `${r.pct}%` }} />
                    </span>
                    <span className="val">{r.value}</span>
                  </div>
                ))}
              </div>
            </div>
            {healthInfo.data?.uptime || healthInfo.data?.started_at ? (
              <div className="text-[10.5px] leading-relaxed text-[var(--muted)]">
                Czas działania: <b className="text-[var(--text-2)]">{healthInfo.data.uptime ?? "—"}</b>
                {healthInfo.data.started_at
                  ? ` · Restart: ${new Date(healthInfo.data.started_at).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
                  : ""}
              </div>
            ) : null}
            <div className="mt-auto flex items-center justify-between text-[11px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                Język:
                {(["pl", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={cn(
                      "rounded px-1.5 py-0.5 font-bold uppercase tracking-wide transition",
                      language === lang
                        ? "bg-[var(--purple-bg)] text-[var(--primary-3)]"
                        : "text-[var(--muted)] hover:text-[var(--text)]",
                    )}
                  >
                    {lang}
                  </button>
                ))}
              </span>
              <button type="button" className="text-[var(--primary-3)] hover:underline" onClick={status.reload}>
                Odśwież
              </button>
            </div>
          </Panel>

          {/* AKTYWNE AGENTY */}
          <Panel className="panel-pad flex flex-col gap-3">
            <div className="hud-section-head">
              <span className="hud-section-icon">
                <Bot className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="hud-section-title">Aktywne agenty</div>
                <div className="hud-section-sub">{ALL_PERSONAS.length} persony w gotowości</div>
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-2.5">
              {ALL_PERSONAS.slice(0, 5).map((p) => (
                <Link
                  key={p.id}
                  to="/agents"
                  className="flex w-[52px] flex-col items-center gap-1.5 text-center"
                  title={`${p.name} — ${p.role}`}
                >
                  <PersonaAvatar name={p.name} pillarId={p.pillarId} size={46} />
                  <span className="max-w-full truncate font-display text-[8.5px] font-bold tracking-[0.06em] text-[var(--text-2)]">
                    {p.name.split(/\s+/)[0].toUpperCase()}
                  </span>
                </Link>
              ))}
              <Link
                to="/agents"
                className="grid h-[46px] w-[46px] place-items-center rounded-full border border-[var(--border-strong)] bg-[rgba(124,58,237,.22)] font-display text-[11px] font-bold text-[var(--primary-3)] transition hover:shadow-[0_0_20px_-4px_var(--glow)]"
                title="Wszystkie persony"
              >
                +{Math.max(0, ALL_PERSONAS.length - 5)}
              </Link>
            </div>
            <Link to="/agents" className="btn btn-ghost btn-sm mt-auto self-start">
              Wszystkie persony <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Panel>

          {/* INFRASTRUKTURA (HADES) — KPI zamiast SHADOW MINING */}
          <Panel className="panel-pad flex flex-col gap-3">
            <div className="hud-section-head">
              <span className="hud-section-icon">
                <Pickaxe className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="hud-section-title">Infrastruktura (HADES)</div>
                <div className="hud-section-sub">Procesy i workery systemu</div>
              </div>
              <span
                className={cn(
                  "hud-pill-live",
                  workers.error ? "hud-pill-live--err" : workersOnline ? "" : "hud-pill-live--off",
                )}
              >
                {workers.error ? "BŁĄD" : workersOnline ? "AKTYWNE" : "WYŁĄCZONE"}
              </span>
            </div>
            <div className="flex items-end gap-4">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[var(--muted)]">Aktywne procesy</div>
                <div className="font-display text-[22px] font-extrabold leading-tight text-[var(--text)]">
                  {workersOnline ?? 0}/{workers.data?.length ?? "—"}
                </div>
                <Sparkline values={workersOnline ? MINING_SERIES : MINING_SERIES.map(() => 0)} height={44} />
              </div>
              <div className="flex shrink-0 flex-col gap-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-2.5 py-1.5">
                  <span className="text-[var(--muted)]">Procesy</span>
                  <span className="font-display text-[11px] font-bold text-[var(--text)]">
                    {workers.data?.length ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-2.5 py-1.5">
                  <span className="text-[var(--muted)]">Aktywne</span>
                  <span className="font-display text-[11px] font-bold text-[var(--green)]">
                    {workersOnline ?? "—"}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-auto flex items-center justify-between text-[11px] text-[var(--muted)]">
              <span>
                Stan:{" "}
                <b className="text-[var(--text-2)]">
                  {workers.error ? "błąd" : workersOnline ? "aktywne" : "wyłączone"}
                </b>
              </span>
              <Link to="/pillars/$pillarId" params={{ pillarId: "HADES" }} className="text-[var(--primary-3)] hover:underline">
                Filar HADES →
              </Link>
            </div>
          </Panel>

          {/* MISJE W TOKU */}
          <Panel className="panel-pad flex flex-col gap-3">
            <div className="hud-section-head">
              <span className="hud-section-icon">
                <ListChecks className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="hud-section-title">Misje w toku</div>
                <div className="hud-section-sub">Decyzje i działania SHADOW</div>
              </div>
            </div>
            <div className="flex items-end gap-4">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[var(--muted)]">Aktywne</div>
                <div className="font-display text-[22px] font-extrabold leading-tight text-[var(--text)]">
                  {isLoggedIn ? missionsStats.active : "—"}
                </div>
                <div className="mt-1 text-[11px] text-[var(--muted)]">
                  Ukończone w tym tyg.: <b className="text-[var(--text-2)]">{isLoggedIn ? missionsStats.doneWeek : "—"}</b>
                </div>
              </div>
            </div>
            <Link to="/missions" className="btn btn-ghost btn-sm mt-auto self-start">
              Otwarte misje <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Panel>
        </div>

        {/* ALERTY KRYTYCZNE — tylko gdy są */}
        {(miningAlerts.data?.length ?? 0) > 0 ? (
          <Panel className="panel-pad flex flex-col gap-2">
            <PanelHeader
              icon={<Shield className="h-5 w-5" />}
              title="Alerty krytyczne"
              subtitle="Sygnały systemowe wymagające uwagi"
            />
            <div className="flex flex-col gap-1.5">
              {miningAlerts.data!.slice(0, 5).map((a, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-3 py-2 text-[12.5px] text-[var(--text-2)]"
                >
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      /crit|error|fatal/i.test(a.level) ? "bg-red-400" : "bg-amber-400",
                    )}
                    aria-hidden="true"
                  />
                  {a.msg}
                </div>
              ))}
            </div>
          </Panel>
        ) : null}

        {/* PUNKTY ZATWIERDZEŃ + STATUS SYSTEMU + MODUŁY */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel className="panel-pad flex flex-col">
            <PanelHeader
              icon={<ListChecks className="h-5 w-5" />}
              title="Punkty zatwierdzeń"
              subtitle="Decyzje czekające na zgodę człowieka"
              right={
                isLoggedIn && pending.data ? (
                  <Badge tone={pending.data.decisions.length ? "amber" : "green"}>
                    {pending.data.decisions.length
                      ? `Oczekuje: ${pending.data.decisions.length}`
                      : "Brak oczekujących"}
                  </Badge>
                ) : null
              }
            />
            {!isLoggedIn ? (
              <EmptyState
                icon={<Clock className="h-6 w-6" />}
                title="Zgody wymagają zalogowania"
                text="Widok akcji oczekujących na zatwierdzenie jest przypisany do Twojego konta."
                action={
                  <Link to="/auth" className="btn btn-primary btn-sm">
                    Zaloguj się
                  </Link>
                }
              />
            ) : pending.loading ? (
              <Spinner label="Wczytuję decyzje…" />
            ) : pending.error ? (
              <Note tone="red" icon={<X className="h-4 w-4" />}>
                {pending.error}
              </Note>
            ) : (pending.data?.decisions.length ?? 0) === 0 ? (
              <EmptyState
                icon={<Check className="h-6 w-6" />}
                title="Brak akcji oczekujących na zatwierdzenie"
                text="Gdy SHADOW zaproponuje operację zmieniającą stan, pojawi się tutaj."
              />
            ) : (
              <div className="flex flex-1 flex-col gap-2.5">
                {pending.data!.decisions.slice(0, 3).map((row) => (
                  <div key={row.id} className="panel-soft p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-[var(--text)]">
                        {humanizeAction(row.akcja)}
                      </span>
                      {row.ryzyko ? (
                        <Badge tone={/wysok|high/i.test(row.ryzyko) ? "red" : /nisk|low/i.test(row.ryzyko) ? "green" : "amber"}>
                          Ryzyko: {riskLabel(row.ryzyko)}
                        </Badge>
                      ) : null}
                      <span className="ml-auto text-[11px] text-[var(--muted)]">
                        {formatRelative(row.created_at)}
                      </span>
                    </div>
                    {row.cel ? <p className="mt-1.5 text-[13px] text-[var(--text-2)]">{row.cel}</p> : null}
                    {row.uzasadnienie ? (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{row.uzasadnienie}</p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Btn
                        variant="primary"
                        size="sm"
                        loading={busyId === row.id}
                        icon={<Check className="h-3.5 w-3.5" />}
                        onClick={() => void decide(row, true)}
                      >
                        Zatwierdź
                      </Btn>
                      <Btn
                        variant="danger-soft"
                        size="sm"
                        disabled={busyId === row.id}
                        icon={<X className="h-3.5 w-3.5" />}
                        onClick={() => void decide(row, false)}
                      >
                        Odrzuć
                      </Btn>
                    </div>
                  </div>
                ))}
                <Link to="/missions" className="btn btn-ghost btn-sm mt-auto self-end">
                  Pokaż wszystkie ({pending.data?.decisions.length ?? 0}){" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </Panel>

          <Panel className="panel-pad flex flex-col">
            <PanelHeader
              icon={<Shield className="h-5 w-5" />}
              title="Status systemu"
              subtitle="Dostawcy modeli i gotowość rdzenia"
              right={
                status.data ? (
                  <Badge tone={status.data.ready ? "green" : "amber"}>
                    {status.data.ready ? "Gotowy" : "ograniczony"}
                  </Badge>
                ) : null
              }
            />
            {!isLoggedIn ? (
              <EmptyState
                icon={<Shield className="h-6 w-6" />}
                title="Status dostępny po zalogowaniu"
                text="Endpoint /api/status wymaga sesji operatora. Publiczny /api/health sprawdzasz w pasku na górze."
                action={
                  <Link to="/auth" className="btn btn-primary btn-sm">
                    Zaloguj się
                  </Link>
                }
              />
            ) : status.loading ? (
              <Spinner label="Sprawdzam dostawców…" />
            ) : status.error ? (
              <Note tone="red" icon={<X className="h-4 w-4" />}>
                {status.error}
              </Note>
            ) : providers.length === 0 ? (
              <EmptyState title="Brak danych o dostawcach" text="Backend nie zwrócił listy providerów." />
            ) : (
              <div className="flex flex-col gap-2">
                {providers.map(([key, raw]) => {
                  const info = (raw ?? {}) as { keys?: number; model?: string };
                  const ok = typeof info.keys === "number" ? info.keys > 0 : Boolean(raw);
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className={cn("pulse-dot", !ok && "off")} aria-hidden="true" />
                        <span className="text-sm font-semibold text-[var(--text)]">
                          {PROVIDER_LABELS[key] ?? key}
                        </span>
                        {info.model ? (
                          <span className="hidden truncate text-xs text-[var(--muted)] sm:inline">{info.model}</span>
                        ) : null}
                      </div>
                      <Badge tone={ok ? "green" : "muted"}>
                        {typeof info.keys === "number" ? `${info.keys} ${info.keys === 1 ? "klucz" : "kluczy"}` : ok ? "aktywny" : "brak"}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>

        {/* OSTATNIA AKTYWNOŚĆ */}
        <Panel className="panel-pad flex flex-col">
          <PanelHeader
            icon={<Activity className="h-5 w-5" />}
            title="Ostatnia aktywność"
            subtitle="Ostatnie zdarzenia systemu SHADOW"
          />
          {!isLoggedIn ? (
            <EmptyState
              icon={<Clock className="h-6 w-6" />}
              title="Aktywność dostępna po zalogowaniu"
              text="Feed zdarzeń jest przypisany do Twojego konta."
              action={
                <Link to="/auth" className="btn btn-primary btn-sm">
                  Zaloguj się
                </Link>
              }
            />
          ) : activityFeed.loading && !activityFeed.data ? (
            <Spinner label="Wczytuję aktywność…" />
          ) : activityFeed.error ? (
            <Note tone="red" icon={<X className="h-4 w-4" />}>
              {activityFeed.error}
            </Note>
          ) : (activityFeed.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={<Activity className="h-6 w-6" />}
              title="Brak ostatniej aktywności"
              text="Gdy SHADOW podejmie działanie lub decyzję, pojawi się tutaj."
            />
          ) : (
            <div className="flex flex-col divide-y divide-[var(--border)]">
              {activityFeed.data!.items.slice(0, 8).map((it, i) => (
                <div key={i} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary-3)]" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-[var(--text)]">
                        {humanizeAction(it.title)}
                      </span>
                      {it.status ? (
                        <Badge tone={/done|approved|zatwierdz/i.test(it.status) ? "green" : /reject/i.test(it.status) ? "red" : "amber"}>
                          {it.status}
                        </Badge>
                      ) : null}
                      <span className="ml-auto shrink-0 text-[11px] text-[var(--muted)]">
                        {it.ts ? formatRelative(toMs(it.ts)) : "—"}
                      </span>
                    </div>
                    {it.detail ? (
                      <p className="mt-0.5 truncate text-[12px] text-[var(--muted)]">{it.detail}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* MODUŁY TECHNICZNE + SKRÓTY */}
        <div className="grid gap-3 md:grid-cols-3">
          {TECH_MODULES.map((mod) => {
            const owner = getPillar(mod.ownerPillarId);
            return (
              <Panel key={mod.id} className="panel-pad flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="code-chip">{mod.name}</span>
                  <Badge tone="primary">{mod.label}</Badge>
                </div>
                <p className="text-[13px] leading-relaxed text-[var(--text-2)]">{mod.description}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--muted)]">
                    Filar {owner?.name} · {mod.ownerNames.join(" + ")}
                  </span>
                  {owner ? (
                    <Link to="/pillars/$pillarId" params={{ pillarId: owner.id }} className="btn btn-ghost btn-sm">
                      Filar <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </div>
              </Panel>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { to: "/automations", icon: Workflow, title: "Automatyzacje", text: "Powiadomienia, e-mail i przegląd wiadomości wg planu." },
              { to: "/memory", icon: Shield, title: "Pamięć", text: "Wspólna pamięć długotrwała i notatki." },
              { to: "/voice", icon: Mic, title: "Rozmowa głosowa", text: "Ciągła rozmowa głosowa z SHADOW z budzeniem „Shadow”, udostępnianiem obrazu i sterowaniem." },
              {
                to: "/api/apk/download",
                icon: Download,
                title: "Aplikacja mobilna",
                text: apkInfo.label
                  ? `${apkInfo.label} — pobierz bezpośrednio (Android).`
                  : "Pobierz APK SHADOW AI bezpośrednio (Android).",
              },
            ] as { to: string; icon: typeof Pickaxe; title: string; text: string }[]
          ).map((item) => {
            const Icon = item.icon;
            const external = item.to.startsWith("http") || item.to.startsWith("/api/");
            const cls =
              "panel-soft group flex items-start gap-3 p-4 transition hover:border-[var(--border-strong)] hover:bg-[var(--purple-bg)]";
            const inner = (
              <>
                <span className="hud-section-icon">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-display text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--text)]">
                    {item.title}
                    <ArrowRight className="h-3.5 w-3.5 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted)]">{item.text}</span>
                </span>
              </>
            );
            return external ? (
              <a
                key={item.to}
                href={item.to}
                {...(item.to.startsWith("/api/") ? { download: "shadow.apk" } : { target: "_blank", rel: "noopener noreferrer" })}
                className={cls}
                data-testid="home-download-apk"
              >
                {inner}
              </a>
            ) : (
              <Link key={item.to} to={item.to as never} className={cls}>
                {inner}
              </Link>
            );
          })}
        </div>
      </div>

      {/* ======================================================= PRAWA KOLUMNA */}
      <div className="flex flex-col gap-4">
      <Panel className="panel-pad flex flex-col gap-3.5">
        <div className="hud-section-head">
          <span className="hud-section-icon">
            <Mic className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="hud-section-title">Rozmowa głosowa</div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-2)]">
              <span className="pulse-dot" aria-hidden="true" />
              SHADOW AI — Online
            </div>
          </div>
        </div>

        <Link to="/voice" className="hud-voice-ring" aria-label="Otwórz rozmowę głosową">
          <img
            src="/assets/voice-robot.jpg"
            alt="SHADOW AI — robot (przed rozpoczęciem rozmowy głosowej)"
            className="h-full w-full object-cover object-top"
          />
        </Link>

        <Waveform bars={34} className="w-full" />
        <div className="flex flex-col items-center gap-1">
          <div className="font-display text-[13px] font-bold tracking-[0.06em] text-white">Gotowy do rozmowy</div>
          <div className="text-[11.5px] text-[var(--muted)]">Kliknij mikrofon, aby rozpocząć rozmowę głosową</div>
        </div>

        <div className="mt-1 flex items-center justify-center gap-5">
          <Link to="/settings" className="hud-icon-btn" title="Ustawienia głosu" aria-label="Ustawienia głosu">
            <Settings2 className="h-5 w-5" />
          </Link>
          <Link to="/voice" className="hud-mic-btn" title="Rozpocznij rozmowę głosową" aria-label="Rozpocznij rozmowę głosową">
            <Mic className="h-7 w-7" />
          </Link>
          <Link to="/" className="hud-hangup-btn" title="Zakończ" aria-label="Zakończ rozmowę">
            <PhoneOff className="h-5 w-5" />
          </Link>
        </div>

        <Link to="/chat" className="btn btn-outline w-full">
          <ArrowUpRight className="h-4 w-4" />
          Przejdź do czatu
        </Link>
      </Panel>

      {/* ---------------------------------------------------------- PORTFEL */}
      <Panel className="panel-pad flex flex-col gap-2.5">
        <div className="hud-section-head">
          <span className="hud-section-icon">
            <Wallet className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="hud-section-title">Mój portfel</div>
            <div className="text-[11.5px] text-[var(--text-2)]">Salda krypto z konta SHADOW · te same co w APK</div>
          </div>
        </div>
        {!isLoggedIn ? (
          <p className="text-[12.5px] text-[var(--muted)]">
            Zaloguj się, aby zobaczyć salda portfeli podpiętych do Twojego konta.
          </p>
        ) : wallet.loading && !wallet.data ? (
          <Spinner label="Pobieram portfel…" />
        ) : wallet.error ? (
          <Note tone="red">{wallet.error}</Note>
        ) : walletCoins.length === 0 ? (
          <p className="text-[12.5px] text-[var(--muted)]">
            Brak sald w odpowiedzi /api/apk/wallet. Adresy portfeli ustawia backend SHADOW na koncie
            (te same, które widzi APK w „Sejf → Portfel”).
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {walletTotal !== null ? (
              <div className="flex items-center justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--purple-bg)] px-2.5 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-2)]">Razem</span>
                <span className="font-display text-[15px] font-bold text-[var(--green,#4ade80)]">
                  ${formatNumber(walletTotal, 2)}
                </span>
              </div>
            ) : null}
            {walletCoins.slice(0, 8).map((c) => (
              <div
                key={c.symbol}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
              >
                <span className="font-display text-[11.5px] font-bold tracking-[0.06em] text-[var(--text)]">
                  {c.symbol}
                </span>
                <span className="text-[11.5px] tabular-nums text-[var(--muted)]">
                  {c.amount.toLocaleString("en-US", { maximumFractionDigits: 6 })} {c.symbol}
                </span>
                <span className="text-[12.5px] font-semibold tabular-nums text-[var(--text-2)]">
                  ${formatNumber(c.usd, 2)}
                </span>
              </div>
            ))}
            <div className="text-[10.5px] text-[var(--muted)]">
              Salda z publicznych adresów — odświeżają się na żywo.
            </div>
          </div>
        )}
        {isLoggedIn && prefs.wallets.length > 0 ? (
          <div className="mt-1 flex flex-col gap-1.5 border-t border-[var(--border)] pt-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-2)]">
              Moje portfele (podpięte adresy)
            </div>
            {prefs.wallets.slice(0, 8).map((w) => {
              const url = explorerUrl(w.coin, w.address);
              return (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
                >
                  <span className="min-w-0">
                    <span className="block font-display text-[11.5px] font-bold tracking-[0.06em] text-[var(--text)]">
                      {w.coin} · {w.label}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--muted)]">{w.address}</span>
                  </span>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[11px] font-semibold text-[var(--primary-3)] hover:underline"
                    >
                      Podgląd ↗
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
        {isLoggedIn && prefs.wallets.length === 0 ? (
          <Link to="/settings" className="text-[11.5px] font-semibold text-[var(--primary-3)] hover:underline">
            Dodaj własne portfele do podglądu w Ustawieniach →
          </Link>
        ) : null}
      </Panel>

      {/* ------------------------------------------- MOJE KONTA / KOMUNIKATORY */}
      <Panel className="panel-pad flex flex-col gap-2.5" data-testid="home-messengers">
        <div className="hud-section-head">
          <span className="hud-section-icon">
            <MessageCircle className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="hud-section-title">Moje konta</div>
            <div className="text-[11.5px] text-[var(--text-2)]">
              Podpięte komunikatory i social media (WhatsApp, Telegram, Facebook, Instagram, X, TikTok…)
            </div>
          </div>
        </div>
        {!isLoggedIn ? (
          <p className="text-[12.5px] text-[var(--muted)]">
            Zaloguj się, aby zobaczyć podpięte konta komunikatorów i social mediów.
          </p>
        ) : prefs.messengers.length === 0 ? (
          <Link to="/settings" className="text-[11.5px] font-semibold text-[var(--primary-3)] hover:underline">
            Brak podpiętych kont. Dodaj WhatsApp, Telegram, Facebook, Instagram, X lub TikTok w Ustawieniach →
          </Link>
        ) : (
          <div className="flex flex-col gap-1.5">
            {prefs.messengers.map((m) => {
              const url = messengerUrl(m.kind, m.value);
              const kindLabel = MESSENGERS.find((x) => x.id === m.kind)?.label || m.kind;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-semibold text-[var(--text)]">
                      {kindLabel} · {m.label}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--muted)]">{m.value}</span>
                  </span>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[11px] font-semibold text-[var(--primary-3)] hover:underline"
                    >
                      Otwórz ↗
                    </a>
                  ) : null}
                </div>
              );
            })}
            <Link to="/settings" className="text-[11px] font-semibold text-[var(--primary-3)] hover:underline">
              Zarządzaj kontami w Ustawieniach →
            </Link>
          </div>
        )}
      </Panel>

      {/* -------------------------------------------------- ODWIEDZAJĄCY */}
      <VisitorPanel />

      {/* -------------------------------------------------- KURSY GIEŁDOWE */}
      <Panel className="panel-pad flex flex-col gap-2.5">
        <div className="hud-section-head">
          <span className="hud-section-icon">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="hud-section-title">Kursy giełdowe</div>
            <div className="text-[11.5px] text-[var(--text-2)]">Podgląd na żywo · wybrana giełda (Ustawienia → Moje połączenia)</div>
          </div>
        </div>
        <MarketRatesCompact limit={5} />
      </Panel>
      </div>
    </div>
  );
}
