import { useMemo, useState } from "react";
import { Database, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, type MemoryItem } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData } from "@/lib/hooks";
import { formatRelative } from "@/lib/format";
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
} from "@/components/shadow/shared";

function categoryTone(cat?: string): "primary" | "blue" | "green" | "amber" | "pink" | "muted" {
  const c = (cat || "").toLowerCase();
  if (c.includes("pref") || c.includes("prefer")) return "pink";
  if (c.includes("fact") || c.includes("fakt")) return "blue";
  if (c.includes("decyz") || c.includes("decision")) return "amber";
  if (c.includes("proced")) return "green";
  if (c.includes("entity") || c.includes("encj")) return "primary";
  return "muted";
}

export function MemoryPage() {
  const { isLoggedIn, incognito } = useShadow();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const memory = useAsyncData((signal) => api.getMemory(signal), [isLoggedIn], isLoggedIn);
  const items = memory.data?.items ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) if (item.category) set.add(item.category);
    return Array.from(set).sort();
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "ALL" && (item.category || "") !== category) return false;
      if (!q) return true;
      return (
        (item.text || "").toLowerCase().includes(q) ||
        (item.source || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
      );
    });
  }, [items, query, category]);

  const remove = async (item: MemoryItem) => {
    setBusyId(item.id);
    try {
      await api.deleteMemory(item.id);
      toast.success("Wpis usunięty z pamięci.");
      memory.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Moduł · ARCHEION · wspólna pamięć"
        title="Pamięć SHADOW"
        subtitle="Wspólna pamięć długotrwała wszystkich person (Hermes, Sokrates i pozostali). Wpisy zapisuje backend po rozmowie — tutaj możesz je przeglądać, filtrować i usuwać."
        actions={
          isLoggedIn ? (
            <Btn
              variant="outline"
              size="sm"
              icon={<RefreshCw className={cn("h-3.5 w-3.5", memory.loading && "animate-spin")} />}
              onClick={memory.reload}
            >
              Odśwież
            </Btn>
          ) : null
        }
      />

      {!isLoggedIn ? (
        <LoginGate
          title="Pamięć wymaga logowania"
          text="Wpisy pamięci są przypisane do Twojego konta i pobierane z /api/apk/memory. Zaloguj się, aby nimi zarządzać."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {incognito ? (
            <Note tone="amber">
              Tryb incognito jest włączony w sesji — nowe rozmowy nie zapisują wpisów do pamięci.
              Możesz go wyłączyć w Ustawieniach lub w nagłówku czatu.
            </Note>
          ) : null}

          <Panel className="panel-pad">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[rgba(6,5,14,.6)] px-3.5 py-2.5 focus-within:border-[var(--border-strong)]">
                <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Szukaj w pamięci…"
                  className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[var(--muted)]"
                  aria-label="Szukaj w pamięci"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategory("ALL")}
                  className={cn("btn btn-sm", category === "ALL" ? "btn-soft" : "btn-ghost")}
                >
                  Wszystkie ({items.length})
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={cn("btn btn-sm", category === c ? "btn-soft" : "btn-ghost")}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </Panel>

          {memory.loading && !memory.data ? (
            <Spinner label="Wczytuję pamięć…" />
          ) : memory.error ? (
            <Note tone="red" icon={<Database className="h-4 w-4" />}>
              {memory.error}
            </Note>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<Database className="h-6 w-6" />}
              title={items.length === 0 ? "Pamięć jest pusta" : "Brak wpisów dla filtra"}
              text={
                items.length === 0
                  ? "Gdy SHADOW zapamięta fakty, preferencje lub decyzje z rozmów, pojawią się tutaj."
                  : "Zmień frazę lub wybierz inny typ wpisu."
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {visible.map((item) => (
                <Panel key={item.id} className="panel-pad flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={categoryTone(item.category)}>{item.category || "ogólne"}</Badge>
                      {item.source ? <span className="text-[11px] text-[var(--muted)]">źródło: {item.source}</span> : null}
                    </div>
                    <Btn
                      variant="danger-soft"
                      size="sm"
                      loading={busyId === item.id}
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void remove(item)}
                      aria-label="Usuń wpis pamięci"
                    >
                      Usuń
                    </Btn>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[var(--text)]">{item.text}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--muted)]">
                    <span className="truncate font-mono">{item.id}</span>
                    <span className="shrink-0">wpis pamięci</span>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Pamięć nie ma znacznika czasu w odpowiedzi API — pomocniczy opis wieku wpisu. */
export function describeMemoryAge(ts: number | undefined): string {
  return formatRelative(ts ?? null);
}
