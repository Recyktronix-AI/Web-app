import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Check,
  Copy,
  Cpu,
  Eye,
  Home,
  Inbox,
  Loader2,
  Lock,
  Palette,
  Pickaxe,
  Scale,
  ShoppingCart,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import {
  ALL_PERSONAS,
  PILLAR_ACCENTS,
  getPillar,
  getTechModule,
  type PillarId,
  type PillarDefinition,
  type TechModuleId,
} from "@/lib/shadow-domain";

export const PILLAR_ICONS: Record<PillarId, LucideIcon> = {
  AGORA: ShoppingCart,
  AREOPAG: Scale,
  ARCHEION: BookOpen,
  ARGOS: Eye,
  HADES: Pickaxe,
  KENTRON: Cpu,
  HESTIA: Home,
  MOUSEION: Palette,
  ETNA: Wrench,
};

export function PillarIcon({ pillarId, className }: { pillarId: PillarId; className?: string }) {
  const Icon = PILLAR_ICONS[pillarId] ?? Cpu;
  return <Icon className={className} aria-hidden="true" />;
}

export function PillarGlyph({
  pillarId,
  size = "md",
}: {
  pillarId: PillarId;
  size?: "sm" | "md" | "lg";
}) {
  const accent = PILLAR_ACCENTS[pillarId];
  const cls = size === "sm" ? "pillar-glyph sm" : size === "lg" ? "pillar-glyph lg" : "pillar-glyph";
  return (
    <span
      className={cls}
      style={{
        color: accent,
        background: `linear-gradient(160deg, color-mix(in srgb, ${accent} 26%, transparent), color-mix(in srgb, ${accent} 7%, transparent))`,
        borderColor: `color-mix(in srgb, ${accent} 48%, transparent)`,
      }}
    >
      <PillarIcon pillarId={pillarId} className={size === "sm" ? "h-5 w-5" : size === "lg" ? "h-8 w-8" : "h-6 w-6"} />
    </span>
  );
}

export function Panel({
  children,
  className,
  glow,
  style,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  style?: CSSProperties;
}) {
  return (
    <section className={cn("panel", glow && "panel-glow", className)} style={style}>
      {children}
    </section>
  );
}

/** Etykieta modułu technicznego (HermesLitePII / EchoVoiceGuard / EgidaShield). */
export function TechModuleBadge({
  moduleId,
  withName,
}: {
  moduleId: TechModuleId;
  withName?: boolean;
}) {
  const mod = getTechModule(moduleId);
  if (!mod) return null;
  return (
    <span
      className="badge badge-blue"
      title={`${mod.name} — ${mod.description}`}
      style={{ fontSize: 10.5, padding: "2px 7px" }}
    >
      {withName ? mod.name : mod.label}
    </span>
  );
}

export function PanelHeader({
  icon,
  title,
  subtitle,
  right,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {icon ? <div className="shrink-0 text-[var(--primary-3)]">{icon}</div> : null}
        <div className="min-w-0">
          <h3 className="font-ui text-[15px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">
            {title}
          </h3>
          {subtitle ? <p className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</p> : null}
        </div>
      </div>
      {right ? <div className="flex shrink-0 items-center gap-2">{right}</div> : null}
    </div>
  );
}

type BtnVariant = "primary" | "outline" | "ghost" | "soft" | "danger" | "danger-soft";

export function Btn({
  variant = "primary",
  size,
  icon,
  loading,
  children,
  className,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "lg";
  icon?: ReactNode;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn("btn", `btn-${variant}`, size === "sm" && "btn-sm", size === "lg" && "btn-lg", className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

type BadgeTone = "primary" | "blue" | "green" | "amber" | "red" | "muted" | "pink";

export function Badge({
  tone = "muted",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={cn("badge", `badge-${tone}`, className)}>{children}</span>;
}

export function statusTone(ok: boolean | null | undefined): BadgeTone {
  return ok === true ? "green" : ok === false ? "red" : "muted";
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("field", className)}>
      {label ? <span className="field-label">{label}</span> : null}
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={typeof label === "string" ? label : "Przełącznik"}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("switch", checked && "on")}
      style={{ opacity: disabled ? 0.5 : 1 }}
    />
  );
  if (!label && !description) return control;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        {label ? <div className="text-sm font-semibold text-[var(--text)]">{label}</div> : null}
        {description ? <div className="mt-0.5 text-xs text-[var(--muted)]">{description}</div> : null}
      </div>
      {control}
    </div>
  );
}

export function Spinner({ label, className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-8 text-sm text-[var(--muted)]", className)}>
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      {label ?? "Ładowanie..."}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="panel-soft flex flex-col items-center justify-center gap-2 px-5 py-9 text-center">
      {icon ? <div className="mb-1 text-[var(--muted)]">{icon}</div> : <Inbox className="mb-1 h-6 w-6 text-[var(--muted)]" />}
      <div className="text-sm font-semibold text-[var(--text)]">{title}</div>
      {text ? <div className="max-w-md text-[13px] text-[var(--muted)]">{text}</div> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Note({
  tone = "default",
  icon,
  children,
  className,
}: {
  tone?: "default" | "amber" | "red" | "green" | "blue" | "primary";
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const cls = tone === "default" ? "note" : `note note-${tone}`;
  return (
    <div className={cn(cls, className)}>
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function PageHead({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <div className="section-label mb-1.5">{eyebrow}</div> : null}
        <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-wide text-[var(--text)] md:text-[32px]">
          {title}
        </h1>
        {subtitle ? <p className="mt-2 max-w-3xl text-sm text-[var(--text-2)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function PersonaAvatar({
  name,
  pillarId,
  size = 44,
  className,
}: {
  name: string;
  pillarId?: PillarId;
  size?: number;
  className?: string;
}) {
  const accent = pillarId ? PILLAR_ACCENTS[pillarId] : "#a855f7";
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className={cn("persona-avatar", className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.3)),
        ["--a" as string]: accent,
      }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function PillarTile({
  pillar,
  active,
  onClick,
}: {
  pillar: PillarDefinition;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={cn("pillar-tile", active && "active")}
      onClick={onClick}
      title={`${pillar.name} — ${pillar.domain}`}
    >
      <PillarGlyph pillarId={pillar.id} />
      <span className="pillar-name">{pillar.name}</span>
    </button>
  );
}

export function LoginGate({
  title = "Wymagane logowanie",
  text = "Ta sekcja korzysta z realnego backendu SHADOW i wymaga zalogowanego konta. Zaloguj się lub utwórz konto — dane są zapisywane po stronie serwera.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <Panel className="panel-pad mx-auto max-w-xl text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
        <Lock className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="font-display text-lg font-bold tracking-wide text-[var(--text)]">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-2)]">{text}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link to="/auth" className="btn btn-primary">
          Zaloguj się / utwórz konto
        </Link>
        <Link to="/" className="btn btn-outline">
          Wróć do startu
        </Link>
      </div>
    </Panel>
  );
}

export function CopyButton({ text, label = "Kopiuj" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Btn
      variant="ghost"
      size="sm"
      icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard niedostępny */
        }
      }}
    >
      {copied ? "Skopiowano" : label}
    </Btn>
  );
}

export function PersonaPill({ name, pillarId }: { name: string; pillarId?: PillarId }) {
  const persona = ALL_PERSONAS.find((p) => p.name === name);
  const pid = pillarId ?? persona?.pillarId;
  const accent = pid ? PILLAR_ACCENTS[pid] : "#a855f7";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium" style={{ borderColor: `${accent}55`, background: `${accent}14`, color: "#fff" }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
      {name}
    </span>
  );
}

export function pillarFromParam(param: string | undefined): PillarDefinition | undefined {
  return param ? getPillar(param) : undefined;
}
