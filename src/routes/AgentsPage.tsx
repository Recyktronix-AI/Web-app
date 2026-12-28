import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, MessageSquare, Search, Users } from "lucide-react";
import {
  ALL_PERSONAS,
  PILLAR_ACCENTS,
  PILLAR_CHAT_MODES,
  PILLAR_ORDER,
  PILLARS,
  getTechModule,
  type PillarId,
} from "@/lib/shadow-domain";
import {
  Badge,
  Btn,
  EmptyState,
  PageHead,
  Panel,
  PersonaAvatar,
  TechModuleBadge,
} from "@/components/shadow/shared";
import { cn } from "@/lib/cn";

type Filter = "ALL" | PillarId;

export function AgentsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_PERSONAS.filter((p) => {
      if (filter !== "ALL" && p.pillarId !== filter) return false;
      if (!q) return true;
      const haystack = [p.name, p.id, p.role, ...p.keywords, ...p.tools, PILLARS[p.pillarId].name]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [filter, query]);

  return (
    <div>
      <PageHead
        eyebrow="Rejestr person · personas_registry"
        title="Persony SHADOW"
        subtitle="25 person w 9 filarach. Każda ma własny zakres, narzędzia i sygnały routingu. Kliknij „Zapytaj”, aby otworzyć czat z odpowiednim trybem filaru."
        actions={<Badge tone="primary">{list.length} / {ALL_PERSONAS.length} person</Badge>}
      />

      <Panel className="panel-pad mb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[rgba(6,5,14,.6)] px-3.5 py-2.5 focus-within:border-[var(--border-strong)]">
            <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj persony, roli, narzędzia lub sygnału…"
              className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[var(--muted)]"
              aria-label="Szukaj persony"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={cn(
                "rounded-full border px-3 py-1.5 font-ui text-[11.5px] font-bold uppercase tracking-[0.1em] transition",
                filter === "ALL"
                  ? "border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--text)]"
                  : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]",
              )}
            >
              Wszystkie
            </button>
            {PILLAR_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 font-ui text-[11.5px] font-bold uppercase tracking-[0.1em] transition",
                  filter === id
                    ? "border-[var(--border-strong)] text-white"
                    : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]",
                )}
                style={
                  filter === id
                    ? { background: `color-mix(in srgb, ${PILLAR_ACCENTS[id]} 26%, transparent)` }
                    : undefined
                }
              >
                {id}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      {list.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="Brak person dla wybranych kryteriów"
          text="Zmień filar lub wyczyść frazę wyszukiwania."
          action={
            <Btn
              variant="soft"
              size="sm"
              onClick={() => {
                setFilter("ALL");
                setQuery("");
              }}
            >
              Wyczyść filtry
            </Btn>
          }
        />
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const pillar = PILLARS[p.pillarId];
            const mod = getTechModule(p.module);
            const accent = PILLAR_ACCENTS[p.pillarId];
            const mode = PILLAR_CHAT_MODES[p.pillarId];
            return (
              <Panel
                key={p.id}
                className="panel-pad flex flex-col gap-3"
                style={{ borderTopColor: accent, borderTopWidth: 2 }}
              >
                <div className="flex items-start gap-3">
                  <PersonaAvatar name={p.name} pillarId={p.pillarId} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[15px] font-bold tracking-[0.04em] text-[var(--text)]">
                        {p.name}
                      </h3>
                      <span className="badge badge-muted" style={{ fontSize: 10.5 }}>
                        {pillar.name}
                      </span>
                      {p.module ? <TechModuleBadge moduleId={p.module} /> : null}
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-2)]">{p.role}</p>
                  </div>
                </div>

                {mod ? (
                  <p className="rounded-xl border border-[var(--border)] bg-[var(--blue-bg)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--text-2)]">
                    {mod.name}: {mod.description}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-1.5">
                  {p.tools.slice(0, 6).map((tool) => (
                    <span key={tool} className="code-chip">
                      {tool}
                    </span>
                  ))}
                  {p.tools.length > 6 ? (
                    <span className="code-chip">+{p.tools.length - 6}</span>
                  ) : null}
                  {p.tools.length === 0 ? (
                    <span className="text-[11.5px] text-[var(--muted)]">moduł / filar bez własnych narzędzi</span>
                  ) : null}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <span className="truncate text-[11px] text-[var(--muted)]">
                    sygnały: {p.keywords.slice(0, 3).join(", ")}
                  </span>
                  <Btn
                    variant="soft"
                    size="sm"
                    icon={<MessageSquare className="h-3.5 w-3.5" />}
                    onClick={() =>
                      navigate({ to: "/chat", search: { q: `${p.name} — `, mode } })
                    }
                  >
                    Zapytaj <ArrowRight className="h-3.5 w-3.5" />
                  </Btn>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
