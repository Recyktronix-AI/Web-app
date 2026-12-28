import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Coins,
  Cpu,
  FileText,
  Gauge,
  Pickaxe,
  RefreshCw,
  Thermometer,
  Wallet,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/shadow-api";
import { useAsyncData, useNow } from "@/lib/hooks";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Badge,
  Btn,
  EmptyState,
  Note,
  PageHead,
  Panel,
  PanelHeader,
  Spinner,
  StatCard,
} from "@/components/shadow/shared";
import { MarketRatesTable } from "@/components/shadow/MarketRates";

type Period = "day" | "week" | "month";

const PERIODS: { id: Period; label: string }[] = [
  { id: "day", label: "Dzień" },
  { id: "week", label: "Tydzień" },
  { id: "month", label: "Miesiąc" },
];

function asArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

function uptimeLabel(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/**
 * SHADOW MINING — niezależny moduł (FastAPI :8788, w produkcji /mining-api).
 * Endpointy publiczne, tylko odczyt danych + ręczne wygenerowanie raportu dziennego.
 */
export function MiningPage() {
  const now = useNow(60000);
  const [period, setPeriod] = useState<Period>("day");
  const [reportBusy, setReportBusy] = useState(false);
  const [manualTick, setManualTick] = useState(0);
  const tick = `${now.getTime()}-${manualTick}`;

  const workers = useAsyncData((s) => api.miningWorkers(s), [tick]);
  const profit = useAsyncData((s) => api.miningProfit(s), [tick]);
  const coins = useAsyncData((s) => api.miningCoins(s), [tick]);
  const alerts = useAsyncData((s) => api.miningAlerts(s), [tick]);
  const reports = useAsyncData((s) => api.miningReports(period, s), [period, tick]);

  const workerRows = asArray(workers.data);
  const coinRows = asArray(coins.data);
  const alertRows = asArray(alerts.data);
  const reportRows = asArray(reports.data);
  const p = profit.data;
  const online = workerRows.filter((w) => String(w.status || "").toLowerCase() === "online").length;
  const miningDown = workers.error && profit.error;

  const refresh = () => setManualTick((t) => t + 1);

  const generateDaily = async () => {
    setReportBusy(true);
    try {
      await api.miningDailyReport();
      toast.success("Raport dzienny wygenerowany.");
      reports.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Niezależny moduł · FastAPI :8788"
        title={
          <span className="flex items-center gap-2.5">
            <Pickaxe className="h-7 w-7 text-[var(--primary-3)]" />
            SHADOW MINING
          </span>
        }
        subtitle="Podgląd koparek, urobku, kosztów prądu i raportów. Dane pochodzą wyłącznie z API modułu SHADOW MINING (/mining-api) — bez porad finansowych."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Btn
              variant="primary"
              size="sm"
              loading={reportBusy}
              icon={<FileText className="h-3.5 w-3.5" />}
              onClick={() => void generateDaily()}
            >
              Raport dzienny
            </Btn>
            <Btn
              variant="outline"
              size="sm"
              icon={<RefreshCw className={cn("h-3.5 w-3.5", (workers.loading || profit.loading) && "animate-spin")} />}
              onClick={refresh}
            >
              Odśwież
            </Btn>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={online > 0 ? "green" : "amber"}>
          {online}/{workerRows.length || 12} workerów online
        </Badge>
        <Badge tone="muted">koszt energii: {p?.cost_per_hour !== undefined ? `${formatNumber(p.cost_per_hour)} zł/h` : "—"}</Badge>
        <span className="text-xs text-[var(--muted)]">auto-odświeżanie co 60 s</span>
      </div>

      {miningDown ? (
        <Note tone="red" icon={<AlertTriangle className="h-4 w-4" />} className="mb-4">
          Brak połączenia z SHADOW MINING (:8788 / /mining-api). {workers.error}
        </Note>
      ) : null}

      {/* ------------------------------------------------------------- KPI */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Hashrate"
          value={p ? formatNumber(p.hashrate, 2) : "—"}
          hint="łącznie (jednostka wg API)"
          icon={<Gauge className="h-4 w-4" />}
          tone="blue"
        />
        <StatCard
          label="Pobór mocy"
          value={p ? `${formatNumber(p.watts, 0)} W` : "—"}
          hint="workery"
          icon={<Zap className="h-4 w-4" />}
          tone="warn"
        />
        <StatCard
          label="Koszt prądu"
          value={p ? `${formatNumber(p.cost_per_hour)} zł/h` : "—"}
          hint="wg stawki modułu"
          icon={<Activity className="h-4 w-4" />}
          tone="bad"
        />
        <StatCard
          label="Przychód"
          value={p ? `${formatNumber(p.revenue_per_hour)} zł/h` : "—"}
          hint="szacunek z modułu"
          icon={<Coins className="h-4 w-4" />}
          tone="ok"
        />
        <StatCard
          label="Netto / dzień"
          value={p ? `${formatNumber(p.net_per_day)} zł` : "—"}
          hint="przychód − koszt prądu"
          icon={<Wallet className="h-4 w-4" />}
          tone={p && p.net_per_day < 0 ? "bad" : p && p.net_per_day > 0 ? "ok" : "primary"}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        {/* ---------------------------------------------------- WORKERY */}
        <Panel className="panel-pad">
          <PanelHeader
            icon={<Cpu className="h-5 w-5" />}
            title="Workery"
            subtitle="Status, temperatury i wydajność koparek"
            right={<Badge tone={online > 0 ? "green" : "amber"}>{online} online</Badge>}
          />
          {workers.loading && !workers.data ? (
            <Spinner label="Pobieram workery…" />
          ) : workers.error ? (
            <Note tone="red">{workers.error}</Note>
          ) : workerRows.length === 0 ? (
            <EmptyState
              icon={<Cpu className="h-6 w-6" />}
              title="Brak workerów w odpowiedzi"
              text="Moduł SHADOW MINING nie zwrócił listy workerów."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Worker</th>
                    <th>Status</th>
                    <th>Temp.</th>
                    <th>Went.</th>
                    <th>Moc</th>
                    <th>Hashrate</th>
                    <th>Uptime</th>
                    <th>Ostatnio</th>
                  </tr>
                </thead>
                <tbody>
                  {workerRows.map((w, idx) => {
                    const isOnline = String(w.status || "").toLowerCase() === "online";
                    const hot = typeof w.temp === "number" && w.temp >= 75;
                    return (
                      <tr key={w.id ?? idx}>
                        <td className="font-semibold text-[var(--text)]">{w.name || `Worker-${idx + 1}`}</td>
                        <td>
                          <span className="inline-flex items-center gap-1.5">
                            <span className={cn("pulse-dot", !isOnline && "off")} aria-hidden="true" />
                            <span className={isOnline ? "text-[var(--green)]" : "text-[var(--muted)]"}>
                              {w.status || "—"}
                            </span>
                          </span>
                        </td>
                        <td>
                          <span className={cn("inline-flex items-center gap-1", hot && "font-semibold text-[var(--red)]")}>
                            <Thermometer className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                            {typeof w.temp === "number" ? `${w.temp}°C` : "—"}
                          </span>
                        </td>
                        <td>{typeof w.fans === "number" ? w.fans : "—"}</td>
                        <td>{typeof w.watts === "number" ? `${w.watts} W` : "—"}</td>
                        <td>{typeof w.hashrate === "number" ? formatNumber(w.hashrate, 2) : "—"}</td>
                        <td>{uptimeLabel(w.uptime)}</td>
                        <td className="whitespace-nowrap text-[var(--muted)]">
                          {w.last_seen ? formatRelative(w.last_seen) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="flex flex-col gap-4">
          {/* ---------------------------------------------------- ALERTY */}
          <Panel className="panel-pad">
            <PanelHeader
              icon={<AlertTriangle className="h-5 w-5" />}
              title="Alerty"
              subtitle="Ostrzeżenia z modułu mining"
              right={<Badge tone={alertRows.length ? "amber" : "green"}>{alertRows.length}</Badge>}
            />
            {alerts.error ? (
              <Note tone="red">{alerts.error}</Note>
            ) : alertRows.length === 0 ? (
              <EmptyState
                icon={<AlertTriangle className="h-6 w-6" />}
                title="Brak alertów"
                text="Moduł nie zgłasza obecnie żadnych ostrzeżeń."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {alertRows.map((a, idx) => {
                  const lvl = String(a.level || "").toLowerCase();
                  const tone = /crit|high|kryt/.test(lvl) ? "red" : /warn|ostrz/.test(lvl) ? "amber" : "blue";
                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-3 py-2.5"
                    >
                      <Badge tone={tone}>{a.level || "info"}</Badge>
                      <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-[var(--text-2)]">{a.msg}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* ------------------------------------------------------ MONETY */}
          <Panel className="panel-pad">
            <PanelHeader
              icon={<Coins className="h-5 w-5" />}
              title="Monety"
              subtitle="Kursy rynkowe: /api/coins, a gdy pusty — wybrana giełda (Ustawienia → Moje połączenia)"
              right={<Badge tone="muted">{coinRows.length}</Badge>}
            />
            {coins.error ? (
              <Note tone="red">{coins.error}</Note>
            ) : coinRows.length === 0 ? (
              <MarketRatesTable />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Moneta</th>
                      <th>Cena (USD)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coinRows.map((coin, idx) => (
                      <tr key={`${coin.symbol ?? coin.name ?? idx}`}>
                        <td>
                          <span className="font-semibold text-[var(--text)]">{coin.symbol ?? coin.name ?? "—"}</span>
                          {coin.symbol && coin.name ? (
                            <span className="ml-2 text-xs text-[var(--muted)]">{coin.name}</span>
                          ) : null}
                        </td>
                        <td>{typeof coin.price_usd === "number" ? `$${formatNumber(coin.price_usd, 4)}` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* ------------------------------------------------------- RAPORTY */}
      <Panel className="panel-pad mt-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="section-label">Historia</div>
            <h2 className="font-display text-[17px] font-bold tracking-wide text-[var(--text)]">
              Raporty dzienne
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={cn("btn btn-sm", period === item.id ? "btn-soft" : "btn-ghost")}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {reports.loading && !reports.data ? (
          <Spinner label="Pobieram raporty…" />
        ) : reports.error ? (
          <Note tone="red">{reports.error}</Note>
        ) : reportRows.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="Brak raportów w wybranym okresie"
            text="Kliknij „Raport dzienny”, aby wygenerować wpis za dzisiaj (POST /api/report/daily)."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dzień</th>
                  <th>Zysk</th>
                  <th>Koszty</th>
                  <th>Śr. hashrate</th>
                  <th>Workery online</th>
                </tr>
              </thead>
              <tbody>
                {reportRows.map((row) => (
                  <tr key={row.day}>
                    <td className="font-semibold text-[var(--text)]">{row.day}</td>
                    <td className={cn("font-semibold", row.profit >= 0 ? "text-[var(--green)]" : "text-[var(--red)]")}>
                      {formatNumber(row.profit)} zł
                    </td>
                    <td>{formatNumber(row.costs)} zł</td>
                    <td>{formatNumber(row.hashrate_avg)}</td>
                    <td>{row.workers_online}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[11.5px] text-[var(--muted)]">
          Ostatnie odświeżenie: {formatDateTime(now.getTime())}. Dane mają charakter poglądowy i nie stanowią porady inwestycyjnej.
        </p>
      </Panel>
    </div>
  );
}
