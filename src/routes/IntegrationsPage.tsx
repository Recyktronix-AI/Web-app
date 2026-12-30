import { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Cpu,
  Plug,
  RefreshCw,
  Search,
  Wrench,
  XCircle,
} from "lucide-react";
import { api, errorMessage } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData } from "@/lib/hooks";
import { cn } from "@/lib/cn";
import {
  Badge,
  Btn,
  EmptyState,
  LoginGate,
  Note,
  PageHead,
  Panel,
  PanelHeader,
  Spinner,
  statusTone,
} from "@/components/shadow/shared";

export function IntegrationsPage() {
  const { isLoggedIn } = useShadow();
  const [tab, setTab] = useState<"tools" | "modules">("tools");
  const [query, setQuery] = useState("");
  const [bridgeBusy, setBridgeBusy] = useState(false);
  const [bridgeNote, setBridgeNote] = useState<string | null>(null);
  const [bridgeReply, setBridgeReply] = useState<string | null>(null);

  const health = useAsyncData(() => api.health(), []);
  const status = useAsyncData(() => api.getStatus(), [isLoggedIn], isLoggedIn);
  const integrations = useAsyncData(() => api.getIntegrations(), [isLoggedIn], isLoggedIn);
  const tools = useAsyncData(() => api.getTools(), [isLoggedIn], isLoggedIn);
  const modules = useAsyncData(() => api.getModules(), [isLoggedIn], isLoggedIn);

  const integrationRows = useMemo(
    () => Object.entries(integrations.data?.integrations ?? {}),
    [integrations.data],
  );
  const providerRows = useMemo(
    () => Object.entries(status.data?.providers ?? {}),
    [status.data],
  );
  const toolRows = useMemo(() => {
    const all = tools.data?.tools ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (tool) =>
        tool.name.toLowerCase().includes(q) || (tool.description || "").toLowerCase().includes(q),
    );
  }, [tools.data, query]);

  const loading =
    status.loading || integrations.loading || tools.loading || modules.loading;
  const reloadAll = () => {
    health.reload();
    status.reload();
    integrations.reload();
    tools.reload();
    modules.reload();
  };

  const sendBridgeTest = async () => {
    if (!isLoggedIn) {
      setBridgeNote("Zaloguj się, aby wysłać test statusu przez /api/chat.");
      return;
    }
    setBridgeBusy(true);
    setBridgeNote(null);
    setBridgeReply(null);
    const started = Date.now();
    try {
      const sessionKey = "shadow_web_session";
      let sessionId = "web";
      try {
        sessionId = localStorage.getItem(sessionKey) || `web_${Date.now().toString(36)}`;
        localStorage.setItem(sessionKey, sessionId);
      } catch {
        sessionId = "web";
      }
      const res = await api.chat({
        text: "Status",
        client: "web",
        session_id: sessionId.slice(0, 40),
      });
      const elapsed = res.elapsed_sec ?? Math.round((Date.now() - started) / 100) / 10;
      setBridgeReply(res.reply || "(pusta odpowiedź)");
      setBridgeNote(
        `Most odpowiedział w ${elapsed} s${res.used_fallback ? " · zapas pamięci" : ""}.`,
      );
    } catch (err) {
      setBridgeNote(errorMessage(err));
    } finally {
      setBridgeBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Diagnostyka · rdzeń SHADOW"
        title="Integracje i moduły"
        subtitle="Stan dostawców modeli, modułów rdzenia, integracji zewnętrznych i narzędzi zarejestrowanych w backendzie :8787."
        actions={
          isLoggedIn ? (
            <Btn
              variant="outline"
              size="sm"
              icon={<RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />}
              onClick={reloadAll}
            >
              Odśwież wszystko
            </Btn>
          ) : null
        }
      />

      <Panel className="panel-pad mb-4">
        <PanelHeader
          icon={<Plug className="h-5 w-5" />}
          title="Most APK — Web"
          subtitle="Wspólne GET /api/health i POST /api/chat dla Web i Androida"
          right={
            <Badge tone={statusTone(health.data?.ok === true)}>
              {health.data?.ok ? "połączony" : health.loading ? "…" : "brak odpowiedzi"}
            </Badge>
          }
        />
        <div className="flex flex-col gap-2 text-sm text-[var(--text-2)]">
          <div className="flex items-center justify-between gap-2">
            <span>Stan mostu</span>
            <span>{health.data?.ok ? "w aplikacji web" : "oczekuje"}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Kontrakt</span>
            <span>/api/health · /api/chat</span>
          </div>
        </div>
        <div className="mt-3">
          <Btn variant="outline" size="sm" disabled={bridgeBusy} onClick={() => void sendBridgeTest()}>
            {bridgeBusy ? "Wysyłam test…" : "Wyślij test statusu"}
          </Btn>
        </div>
        {bridgeNote ? <Note className="mt-3">{bridgeNote}</Note> : null}
        {bridgeReply ? <p className="mt-2 text-sm text-[var(--text)]">{bridgeReply}</p> : null}
      </Panel>

      {!isLoggedIn ? (
        <LoginGate
          title="Integracje wymagają logowania"
          text="Endpointy /api/status, /api/integrations, /api/tools i /api/modules są chronione sesją operatora. Publicznie działa tylko /api/health."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {loading && !status.data && !tools.data ? <Spinner label="Pobieram dane diagnostyczne…" /> : null}

          {/* health + providers */}
          <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
            <Panel className="panel-pad">
              <PanelHeader
                icon={<Activity className="h-5 w-5" />}
                title="Rdzeń :8787"
                subtitle="Publiczny health-check i gotowość"
                right={
                  <Badge tone={statusTone(health.data?.ok && status.data?.ready !== false)}>
                    {health.data?.ok ? "online" : health.loading ? "…" : "offline"}
                  </Badge>
                }
              />
              {health.error ? (
                <Note tone="red" className="mb-3">
                  {health.error}
                </Note>
              ) : null}
              {status.loading && !status.data ? (
                <Spinner />
              ) : status.error ? (
                <Note tone="red">{status.error}</Note>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-[var(--text-2)]">Rdzeń gotowy</span>
                    <Badge tone={statusTone(status.data?.ready === true)}>
                      {status.data?.ready ? "ready" : "nie"}
                    </Badge>
                  </div>
                  {providerRows.length === 0 ? (
                    <p className="text-xs text-[var(--muted)]">Brak danych o providerach.</p>
                  ) : (
                    providerRows.map(([key, raw]) => {
                      const info = (raw ?? {}) as { keys?: number; model?: string };
                      const ok = typeof info.keys === "number" ? info.keys > 0 : Boolean(raw);
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-3 py-2"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-sm">
                            <span className={cn("pulse-dot", !ok && "off")} aria-hidden="true" />
                            <span className="font-semibold capitalize text-[var(--text)]">{key}</span>
                            {info.model ? (
                              <span className="hidden truncate text-xs text-[var(--muted)] sm:inline">
                                {info.model}
                              </span>
                            ) : null}
                          </span>
                          <Badge tone={ok ? "green" : "muted"}>
                            {typeof info.keys === "number" ? `${info.keys} kluczy` : ok ? "aktywny" : "brak"}
                          </Badge>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </Panel>

            <Panel className="panel-pad">
              <PanelHeader
                icon={<Plug className="h-5 w-5" />}
                title="Integracje zewnętrzne"
                subtitle="Status adapterów z /api/integrations"
                right={<Badge tone="muted">{integrationRows.length} wpisów</Badge>}
              />
              {integrations.loading && !integrations.data ? (
                <Spinner />
              ) : integrations.error ? (
                <Note tone="red">{integrations.error}</Note>
              ) : integrationRows.length === 0 ? (
                <EmptyState title="Brak integracji" text="Backend nie zwrócił żadnych adapterów." />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {integrationRows.map(([key, value]) => (
                    <div
                      key={key}
                      className="rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5 font-ui text-[12.5px] font-bold uppercase tracking-[0.1em] text-[var(--text)]">
                          {value?.ok ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--green)]" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                          )}
                          <span className="truncate">{key}</span>
                        </span>
                        <Badge tone={statusTone(Boolean(value?.ok))}>{value?.ok ? "ok" : "brak"}</Badge>
                      </div>
                      {value?.detail ? (
                        <p className="mt-1.5 break-words text-[11.5px] leading-relaxed text-[var(--muted)]">
                          {value.detail}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* tools / modules */}
          <Panel className="panel-pad">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className={cn("btn btn-sm", tab === "tools" ? "btn-soft" : "btn-ghost")}
                  onClick={() => setTab("tools")}
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Narzędzia ({tools.data?.count ?? tools.data?.tools?.length ?? "—"})
                </button>
                <button
                  type="button"
                  className={cn("btn btn-sm", tab === "modules" ? "btn-soft" : "btn-ghost")}
                  onClick={() => setTab("modules")}
                >
                  <Cpu className="h-3.5 w-3.5" />
                  Moduły rdzenia ({modules.data?.modules?.length ?? "—"})
                </button>
              </div>
              {tab === "tools" ? (
                <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-[var(--border)] bg-[rgba(6,5,14,.6)] px-3 py-2 sm:max-w-xs">
                  <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtruj narzędzia…"
                    className="w-full min-w-0 bg-transparent text-[13px] outline-none placeholder:text-[var(--muted)]"
                    aria-label="Filtruj narzędzia"
                  />
                </div>
              ) : modules.data?.license?.plan ? (
                <Badge tone="primary">plan: {String(modules.data.license.plan)}</Badge>
              ) : null}
            </div>

            {tab === "tools" ? (
              tools.loading && !tools.data ? (
                <Spinner />
              ) : tools.error ? (
                <Note tone="red">{tools.error}</Note>
              ) : toolRows.length === 0 ? (
                <EmptyState title="Brak narzędzi" text="Backend nie zwrócił narzędzi dla tego filtra." />
              ) : (
                <div className="grid max-h-[520px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
                  {toolRows.map((tool) => (
                    <div
                      key={tool.name}
                      className="rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-3 py-2.5"
                      title={tool.description}
                    >
                      <div className="truncate font-mono text-[12px] font-semibold text-[var(--primary-3)]">
                        {tool.name}
                      </div>
                      <div className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-[var(--muted)]">
                        {tool.description || "—"}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : modules.loading && !modules.data ? (
              <Spinner />
            ) : modules.error ? (
              <Note tone="red">{modules.error}</Note>
            ) : (modules.data?.modules?.length ?? 0) === 0 ? (
              <EmptyState title="Brak modułów" text="Backend nie zwrócił listy modułów rdzenia." />
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {modules.data!.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="panel-soft flex flex-col gap-2 p-3.5"
                    style={{ opacity: mod.locked ? 0.72 : 1 }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-ui text-[13px] font-bold uppercase tracking-[0.1em] text-[var(--text)]">
                        {mod.name || mod.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {mod.plan ? <Badge tone="primary">{mod.plan}</Badge> : null}
                        <Badge tone={mod.locked ? "amber" : "green"}>{mod.locked ? "zablokowany" : "aktywny"}</Badge>
                      </div>
                    </div>
                    <p className="text-[12.5px] leading-relaxed text-[var(--text-2)]">{mod.desc || "—"}</p>
                    <span className="code-chip mt-auto self-start">{mod.id}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
