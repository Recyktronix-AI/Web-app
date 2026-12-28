import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Bot, Shield, Users } from "lucide-react";
import { PILLARS, PILLAR_ORDER, TECH_MODULES, type PillarId } from "@/lib/shadow-domain";
import {
  Badge,
  PageHead,
  Panel,
  PersonaAvatar,
  PillarGlyph,
  TechModuleBadge,
} from "@/components/shadow/shared";

const ACCENT_BORDER: Record<PillarId, string> = {
  AGORA: "var(--amber)",
  AREOPAG: "var(--pink)",
  ARCHEION: "var(--electric)",
  ARGOS: "var(--green)",
  HADES: "var(--primary-3)",
  KENTRON: "#818cf8",
  HESTIA: "var(--green)",
  MOUSEION: "var(--pink)",
  ETNA: "var(--amber)",
};

export function PillarsPage() {
  const navigate = useNavigate();
  return (
    <div>
      <PageHead
        eyebrow="Struktura SHADOW · 9 filarów"
        title="Filary operacyjne"
        subtitle="Każdy filar ma własny zespół person, narzędzia i domyślny tryb pracy. Routing między filarami wykonuje rdzeń SHADOW — filary dzielą jedną pamięć i jeden rejestr person."
        actions={
          <Link to="/agents" className="btn btn-outline btn-sm">
            <Users className="h-4 w-4" />
            Wszystkie persony (25)
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PILLAR_ORDER.map((id) => {
          const pillar = PILLARS[id];
          return (
            <Panel
              key={id}
              className="panel-pad reveal-up flex flex-col gap-3"
              style={{ borderTopColor: ACCENT_BORDER[id], borderTopWidth: 2 }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <PillarGlyph pillarId={id} size="lg" />
                  <div className="min-w-0">
                    <h2 className="font-display text-[17px] font-extrabold tracking-[0.06em] text-[var(--text)]">
                      {pillar.name}
                    </h2>
                    <div className="font-ui text-[11.5px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                      {pillar.domain}
                    </div>
                  </div>
                </div>
                <Badge tone="muted">
                  {pillar.personas.length} {pillar.personas.length === 1 ? "persona" : "person" + (pillar.personas.length >= 5 ? "" : "y")}
                </Badge>
              </div>

              <p className="text-[13.5px] leading-relaxed text-[var(--text-2)]">{pillar.description}</p>

              <div className="flex flex-wrap items-center gap-1.5">
                {pillar.personas.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[rgba(255,255,255,.03)] py-0.5 pl-0.5 pr-2.5"
                  >
                    <PersonaAvatar name={p.name} pillarId={id} size={22} />
                    <span className="text-[12px] font-medium text-[var(--text-2)]">{p.name}</span>
                    {p.module ? <TechModuleBadge moduleId={p.module} /> : null}
                  </span>
                ))}
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <span className="truncate text-[11.5px] text-[var(--muted)]">
                  tryb: <span className="font-semibold text-[var(--text-2)]">{pillar.defaultMode.modeName}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/pillars/$pillarId"
                    params={{ pillarId: id }}
                    className="btn btn-soft btn-sm"
                  >
                    Otwórz filar
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Panel>
          );
        })}
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {TECH_MODULES.map((mod) => (
          <Panel key={mod.id} className="panel-pad">
            <div className="flex items-center justify-between gap-2">
              <span className="font-ui text-[13px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">
                {mod.name}
              </span>
              <Badge tone="primary">{mod.label}</Badge>
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-2)]">{mod.description}</p>
            <div className="mt-3 flex items-center justify-between text-[11.5px] text-[var(--muted)]">
              <span>należy do filaru {mod.ownerPillarId}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate({ to: "/pillars/$pillarId", params: { pillarId: mod.ownerPillarId } })}
              >
                <Shield className="h-3.5 w-3.5" />
                {mod.ownerNames.join(" + ")}
              </button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
