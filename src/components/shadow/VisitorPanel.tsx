import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Users } from "lucide-react";
import { Panel } from "@/components/shadow/shared";
import { cn } from "@/lib/cn";

/**
 * Publiczny licznik odwiedzin (backend SHADOW: /api/visitors, /api/visitors/hit).
 * - visitor ID w localStorage (wspólny klucz ze sklepem),
 * - wejście zliczane raz na sesję przeglądarki (sessionStorage),
 * - statystyki odświeżane co 60 s oraz po powrocie do karty.
 */

export interface VisitorStats {
  ok?: boolean;
  site?: string;
  visitors_total?: number;
  visitors_today?: number;
  visitors_online?: number;
  views_total?: number;
  views_today?: number;
  updated?: number;
}

const VISITOR_KEY = "recy_visitor_id_v1";
const HIT_KEY = "recy_visitor_hit_v1";
const POLL_MS = 60_000;
const ID_RE = /^[A-Za-z0-9._:-]{8,80}$/;

function visitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_KEY);
    if (saved && ID_RE.test(saved)) return saved;
    const fresh =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(VISITOR_KEY, fresh);
    return fresh;
  } catch {
    return "";
  }
}

function fmt(n: number | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n)) return "—";
  try {
    return n.toLocaleString("pl-PL");
  } catch {
    return String(n);
  }
}

export function useVisitorStats(site: "webapp" | "shop" = "webapp") {
  const [stats, setStats] = useState<VisitorStats | null>(null);
  const [failed, setFailed] = useState(false);
  const hitRequested = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/visitors?site=${site}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as VisitorStats;
      if (data && data.ok !== false) {
        setStats(data);
        setFailed(false);
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    }
  }, [site]);

  useEffect(() => {
    let counted = false;
    try {
      counted = sessionStorage.getItem(HIT_KEY) === "1";
    } catch {
      /* brak dostępu do sessionStorage */
    }
    if (!counted && !hitRequested.current) {
      hitRequested.current = true;
      fetch("/api/visitors/hit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ site, visitor: visitorId() }),
        keepalive: true,
      })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((data: VisitorStats) => {
          if (data && data.ok !== false) {
            setStats(data);
            setFailed(false);
          }
          try {
            sessionStorage.setItem(HIT_KEY, "1");
          } catch {
            /* ignore */
          }
        })
        .catch(() => {
          void load();
        });
    } else {
      void load();
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [site, load]);

  return { stats, failed };
}

export function VisitorPanel({ className }: { className?: string }) {
  const { stats, failed } = useVisitorStats("webapp");
  const cells: { label: string; value: number | undefined; live?: boolean }[] = [
    { label: "Łącznie", value: stats?.visitors_total },
    { label: "Dziś", value: stats?.visitors_today },
    { label: "Online", value: stats?.visitors_online, live: true },
  ];

  return (
    <Panel className={cn("panel-pad flex flex-col gap-3", className)}>
      <div className="hud-section-head" data-testid="visitors-panel">
        <span className="hud-section-icon">
          <Users className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="hud-section-title">Odwiedzający</div>
          <div className="text-[11.5px] text-[var(--text-2)]">
            Licznik odwiedzin SHADOW AI · na żywo
          </div>
        </div>
        <span className="hud-pill-live">{failed ? "BRAK DANYCH" : stats ? "LIVE" : "…"}</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {cells.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-[var(--border)] bg-[rgba(8,4,20,.55)] px-2.5 py-2 text-center"
            title={c.label === "Online" ? "Odwiedzający aktywni w ostatnich 5 minutach" : undefined}
          >
            <div className="font-display text-[21px] font-extrabold leading-none tracking-tight text-[var(--text)] tabular-nums">
              {fmt(c.value)}
            </div>
            <div
              className={cn(
                "mt-1.5 font-display text-[9px] font-bold uppercase tracking-[0.14em]",
                c.live ? "text-[var(--green)]" : "text-[var(--muted)]",
              )}
            >
              {c.live && (
                <span
                  className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[var(--green)] align-middle"
                  style={{ boxShadow: "0 0 6px var(--green)" }}
                  aria-hidden="true"
                />
              )}
              {c.label}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Odsłony dziś: <strong className="font-semibold text-[var(--text-2)]">{fmt(stats?.views_today)}</strong>
        </span>
        <span>
          Łącznie: <strong className="font-semibold text-[var(--text-2)]">{fmt(stats?.views_total)}</strong>
        </span>
      </div>
    </Panel>
  );
}
