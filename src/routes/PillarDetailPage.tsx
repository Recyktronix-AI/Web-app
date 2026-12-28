import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Bot, ShieldCheck, Wrench } from "lucide-react";
import {
  ALL_PERSONAS,
  PILLAR_ACCENTS,
  PILLAR_CHAT_MODES,
  TECH_MODULES,
  getPillar,
  getTechModule,
} from "@/lib/shadow-domain";
import {
  Badge,
  Btn,
  EmptyState,
  PageHead,
  Panel,
  PersonaAvatar,
  PillarGlyph,
  TechModuleBadge,
} from "@/components/shadow/shared";
import { PillarModePanel } from "@/components/shadow/PillarModePanel";

export function PillarDetailPage({ pillarId }: { pillarId: string }) {
  const navigate = useNavigate();
  const pillar = getPillar(pillarId);

  if (!pillar) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          icon={<Bot className="h-6 w-6" />}
          title={`Nie znaleziono filaru „${pillarId}”`}
          text="Dostępne filary: AGORA, AREOPAG, ARCHEION, ARGOS, HADES, KENTRON, HESTIA, MOUSEION, ETNA."
          action={
            <Link to="/pillars" className="btn btn-primary btn-sm">
              Wróć do listy filarów
            </Link>
          }
        />
      </div>
    );
  }

  const accent = PILLAR_ACCENTS[pillar.id];
  const modules = TECH_MODULES.filter((m) => m.ownerPillarId === pillar.id);

  return (
    <div className="flex flex-col gap-5">
      <Link to="/pillars" className="btn btn-ghost btn-sm self-start">
        <ArrowLeft className="h-3.5 w-3.5" />
        Wszystkie filary
      </Link>

      <PageHead
        eyebrow={`Filar ${pillar.name} · ${pillar.domain}`}
        title={
          <span className="flex items-center gap-3">
            <PillarGlyph pillarId={pillar.id} size="lg" />
            <span>{pillar.name}</span>
          </span>
        }
        subtitle={pillar.description}
        actions={
          <Badge tone="primary">
            {pillar.personas.length} {pillar.personas.length === 1 ? "persona" : "person"}
          </Badge>
        }
      />

      <Panel className="panel-pad" style={{ borderLeft: `3px solid ${accent}` }}>
        <div className="section-label mb-1.5">Charakter pracy filaru</div>
        <p className="text-[14px] leading-relaxed text-[var(--text)]">{pillar.character}</p>
      </Panel>

      <PillarModePanel pillar={pillar} />

      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <div>
            <div className="section-label">Zespół filaru</div>
            <h2 className="font-display text-[18px] font-bold tracking-wide text-[var(--text)]">
              Persony ({pillar.personas.length})
            </h2>
          </div>
          <span className="text-xs text-[var(--muted)]">rejestr: personas_registry · backend SHADOW</span>
        </div>

        <div className="grid gap-3.5 md:grid-cols-2">
          {pillar.personas.map((p) => {
            const mod = getTechModule(p.module);
            return (
              <Panel key={p.id} className="panel-pad flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <PersonaAvatar name={p.name} pillarId={pillar.id} size={50} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[15.5px] font-bold tracking-[0.04em] text-[var(--text)]">
                        {p.name}
                      </h3>
                      <span className="code-chip">{p.id}</span>
                      {p.module ? <TechModuleBadge moduleId={p.module} withName /> : null}
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-2)]">{p.role}</p>
                  </div>
                </div>

                {mod ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--blue-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-2)]">
                    <ShieldCheck className="mr-1.5 inline h-3.5 w-3.5 text-[var(--electric)]" aria-hidden="true" />
                    <strong className="text-[var(--text)]">{mod.name}</strong> — {mod.description}
                  </div>
                ) : null}

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                    Narzędzia backendu ({p.tools.length})
                  </div>
                  {p.tools.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {p.tools.map((tool) => (
                        <span key={tool} className="code-chip">
                          {tool}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--muted)]">
                      Brak własnych narzędzi — persona działa w obrębie modułu technicznego / filaru.
                    </p>
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
                  <span className="mr-1 text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">Sygnały:</span>
                  {p.keywords.slice(0, 8).map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-2 py-0.5 text-[11px] text-[var(--text-2)]"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                <div className="flex justify-end">
                  <Btn
                    variant="soft"
                    size="sm"
                    icon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() =>
                      navigate({
                        to: "/chat",
                        search: { q: `${p.name} — `, mode: PILLAR_CHAT_MODES[pillar.id] },
                      })
                    }
                  >
                    Zapytaj jako {p.name}
                  </Btn>
                </div>
              </Panel>
            );
          })}
        </div>
      </section>

      {modules.length ? (
        <section>
          <div className="section-label mb-2">Moduły techniczne filaru</div>
          <div className="grid gap-3 md:grid-cols-2">
            {modules.map((mod) => (
              <Panel key={mod.id} className="panel-pad">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-ui text-[13px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">
                    {mod.name}
                  </span>
                  <Badge tone="blue">{mod.label}</Badge>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-2)]">{mod.description}</p>
                <p className="mt-2 text-xs text-[var(--muted)]">Obsługa: {mod.ownerNames.join(" + ")}</p>
              </Panel>
            ))}
          </div>
        </section>
      ) : null}

      <p className="pb-2 text-center text-[11.5px] text-[var(--muted)]">
        Łącznie {ALL_PERSONAS.length} person w 9 filarach. Rejestr i routing po stronie backendu SHADOW.
      </p>
    </div>
  );
}
