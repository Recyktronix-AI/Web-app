import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  ListChecks,
  RefreshCw,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, type DecisionRow } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData } from "@/lib/hooks";
import { formatDateTime, formatRelative, humanizeAction, riskLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Badge,
  Btn,
  EmptyState,
  LoginGate,
  Note,
  PageHead,
  Panel,
  Spinner,
  StatCard,
} from "@/components/shadow/shared";

type Tab = "pending" | "approved" | "rejected" | "all";

const RISK_TONE = (risk?: string): "red" | "amber" | "green" | "muted" => {
  const r = (risk || "").toLowerCase();
  if (/wysok|high|krytycz|crit/.test(r)) return "red";
  if (/nisk|low/.test(r)) return "green";
  if (r) return "amber";
  return "muted";
};

const STATUS_TONE = (status?: string): "amber" | "green" | "red" | "muted" => {
  const s = (status || "").toLowerCase();
  if (s === "pending" || s === "oczekuje") return "amber";
  if (s === "approved" || s === "zatwierdz") return "green";
  if (s === "rejected" || s === "odrzucon") return "red";
  return "muted";
};

const STATUS_LABEL: Record<string, string> = {
  pending: "oczekuje",
  approved: "zatwierdzona",
  rejected: "odrzucona",
};

export function MissionsPage() {
  const { isLoggedIn } = useShadow();
  const [tab, setTab] = useState<Tab>("pending");
  const [busyId, setBusyId] = useState<string | null>(null);

  const decisions = useAsyncData(
    (signal) => api.getDecisions(undefined, signal),
    [isLoggedIn],
    isLoggedIn,
  );
  const rows: DecisionRow[] = decisions.data?.decisions ?? [];

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const row of rows) {
      const s = (row.status || "pending").toLowerCase();
      if (s === "pending") pending += 1;
      else if (s === "approved") approved += 1;
      else if (s === "rejected") rejected += 1;
    }
    return { pending, approved, rejected, all: rows.length };
  }, [rows]);

  const visible = useMemo(() => {
    if (tab === "all") return rows;
    return rows.filter((r) => (r.status || "pending").toLowerCase() === tab);
  }, [rows, tab]);

  const decide = async (row: DecisionRow, approve: boolean) => {
    setBusyId(row.id);
    try {
      await api.decide(row.id, approve);
      toast.success(approve ? "Decyzja zatwierdzona." : "Decyzja odrzucona.");
      decisions.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Governance · decision engine"
        title="Misje i zgody"
        subtitle="Każda operacja zmieniająca stan (płatność, wysyłka, zmiana w systemie) wymaga jawnej zgody operatora. Zatwierdzenie lub odrzucenie trafia do dziennika decyzji razem z wynikiem."
        actions={
          isLoggedIn ? (
            <Btn
              variant="outline"
              size="sm"
              icon={<RefreshCw className={cn("h-3.5 w-3.5", decisions.loading && "animate-spin")} />}
              onClick={decisions.reload}
            >
              Odśwież
            </Btn>
          ) : null
        }
      />

      {!isLoggedIn ? (
        <LoginGate
          title="Zgody wymagają logowania"
          text="Decyzje oczekujące na zatwierdzenie i historia są przypisane do Twojego konta (/api/apk/decisions)."
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Oczekujące"
              value={counts.pending}
              tone={counts.pending ? "warn" : "ok"}
              icon={<Clock className="h-4 w-4" />}
            />
            <StatCard label="Zatwierdzone" value={counts.approved} tone="ok" icon={<CheckCircle2 className="h-4 w-4" />} />
            <StatCard label="Odrzucone" value={counts.rejected} tone="bad" icon={<XCircle className="h-4 w-4" />} />
            <StatCard label="Wszystkie" value={counts.all} tone="primary" icon={<ListChecks className="h-4 w-4" />} />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["pending", `Oczekujące (${counts.pending})`],
                ["approved", `Zatwierdzone (${counts.approved})`],
                ["rejected", `Odrzucone (${counts.rejected})`],
                ["all", `Wszystkie (${counts.all})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn("btn btn-sm", tab === key ? "btn-soft" : "btn-ghost")}
              >
                {label}
              </button>
            ))}
          </div>

          {decisions.loading && !decisions.data ? (
            <Spinner label="Wczytuję decyzje…" />
          ) : decisions.error ? (
            <Note tone="red" icon={<ShieldAlert className="h-4 w-4" />}>
              {decisions.error}
            </Note>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<Check className="h-6 w-6" />}
              title={
                tab === "pending"
                  ? "Brak akcji oczekujących na zatwierdzenie"
                  : tab === "all"
                    ? "Brak zarejestrowanych decyzji"
                    : "Brak decyzji w tej kategorii"
              }
              text={
                tab === "pending"
                  ? "Gdy SHADOW zaproponuje operację wymagającą zgody, pojawi się tutaj z przyciskami Zatwierdź / Odrzuć."
                  : "Zmień zakładkę, aby zobaczyć inne decyzje."
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              {visible.map((row) => {
                const pending = (row.status || "pending").toLowerCase() === "pending";
                const status = (row.status || "pending").toLowerCase();
                return (
                  <Panel key={row.id} className="panel-pad" glow={pending}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border-strong)]"
                          style={{
                            background: pending ? "var(--amber-bg)" : "rgba(255,255,255,.03)",
                            color: pending ? "var(--amber)" : "var(--muted)",
                          }}
                        >
                          {pending ? <Clock className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-[15px] font-bold tracking-[0.05em] text-[var(--text)]">
                              {humanizeAction(row.akcja)}
                            </h2>
                            <Badge tone={STATUS_TONE(status)}>{STATUS_LABEL[status] ?? status}</Badge>
                            {row.ryzyko ? <Badge tone={RISK_TONE(row.ryzyko)}>Ryzyko: {riskLabel(row.ryzyko)}</Badge> : null}
                          </div>
                          {row.cel ? (
                            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text)]">
                              <span className="text-[var(--muted)]">Cel: </span>
                              {row.cel}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="text-right text-[11.5px] leading-relaxed text-[var(--muted)]">
                        <div title={formatDateTime(row.created_at)}>utworzono {formatRelative(row.created_at)}</div>
                        {row.decided_at ? <div>decyzja {formatDateTime(row.decided_at)}</div> : null}
                        {row.decided_by ? <div>przez: {row.decided_by}</div> : null}
                      </div>
                    </div>

                    {row.propozycja ? (
                      <div className="mt-3 rounded-xl border border-[var(--border)] bg-[rgba(6,5,14,.45)] p-3.5">
                        <div className="section-label mb-1 text-[10px]">Propozycja działania</div>
                        <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--text-2)]">
                          {row.propozycja}
                        </p>
                      </div>
                    ) : null}

                    {row.uzasadnienie ? (
                      <p className="mt-2.5 text-xs leading-relaxed text-[var(--muted)]">
                        <span className="font-semibold text-[var(--text-2)]">Uzasadnienie: </span>
                        {row.uzasadnienie}
                      </p>
                    ) : null}

                    {pending ? (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3.5">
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
                        <span className="text-[11.5px] text-[var(--muted)]">
                          Decyzja jest nieodwracalna i zapisuje się w dzienniku.
                        </span>
                      </div>
                    ) : null}
                  </Panel>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
