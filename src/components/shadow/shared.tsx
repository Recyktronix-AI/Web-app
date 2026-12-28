export {
  PILLAR_ICONS,
  PillarIcon,
  PillarGlyph,
  Panel,
  PanelHeader,
  Btn,
  Badge,
  statusTone,
  Field,
  Toggle,
  Spinner,
  EmptyState,
  Note,
  PageHead,
  PersonaAvatar,
  PillarTile,
  LoginGate,
  CopyButton,
  PersonaPill,
  pillarFromParam,
  TechModuleBadge,
} from "./ui";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Karta statystyki (KPI). */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "ok" | "warn" | "bad" | "primary" | "blue";
  className?: string;
}) {
  const color =
    tone === "ok"
      ? "var(--green)"
      : tone === "warn"
        ? "var(--amber)"
        : tone === "bad"
          ? "var(--red)"
          : tone === "blue"
            ? "var(--electric)"
            : "var(--primary-3)";
  return (
    <div className={cn("panel-soft relative overflow-hidden p-4", className)}>
      <div
        className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full opacity-40 blur-2xl"
        style={{ background: color }}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="section-label text-[10.5px]">{label}</div>
          <div className="mt-1.5 font-display text-[22px] font-extrabold leading-none text-[var(--text)]">
            {value}
          </div>
          {hint ? <div className="mt-1.5 text-[11.5px] leading-snug text-[var(--muted)]">{hint}</div> : null}
        </div>
        {icon ? (
          <div
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border"
            style={{ color, borderColor: "var(--border)", background: "rgba(255,255,255,.03)" }}
          >
            {icon}
          </div>
        ) : null}
      </div>
    </div>
  );
}
