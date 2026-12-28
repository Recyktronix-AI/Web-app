import { cn } from "@/lib/cn";
import { ShadowHood, ShadowOrb, Waveform } from "./visuals";

export type AvatarVisualState = "idle" | "listening" | "thinking" | "speaking";

const STATE_LABEL: Record<AvatarVisualState, string> = {
  idle: "Gotowość",
  listening: "Słucham…",
  thinking: "Myślę…",
  speaking: "Mówię…",
};

/**
 * Scena awatara głosowego SHADOW: holograficzna kula + postać w kapturze,
 * pierścienie orbitujące i fala głosu. Czysty CSS/SVG.
 */
export function ShadowAvatarCanvas({
  state = "idle",
  compact = false,
  showHood = true,
  onOrbClick,
  className,
}: {
  state?: AvatarVisualState;
  compact?: boolean;
  showHood?: boolean;
  onOrbClick?: () => void;
  className?: string;
}) {
  const active = state === "listening" || state === "speaking";
  return (
    <div
      className={cn(
        "relative isolate mx-auto flex w-full select-none flex-col items-center justify-center overflow-hidden rounded-[26px] border border-[var(--border-strong)]",
        compact ? "min-h-[260px] py-6" : "min-h-[390px] py-10",
        className,
      )}
      style={{
        background:
          "radial-gradient(420px 300px at 50% 42%, var(--glow) 0%, transparent 68%), radial-gradient(600px 380px at 12% 10%, rgba(56,132,248,.18), transparent 70%), linear-gradient(170deg, #131c4a 0%, #0a1030 55%, #05081a 100%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.08), 0 26px 70px -34px var(--glow)",
      }}
    >
      {/* siatka tła */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse 70% 62% at 50% 45%, #000 25%, transparent 78%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 62% at 50% 45%, #000 25%, transparent 78%)",
        }}
        aria-hidden="true"
      />

      {/* orbita 1 */}
      <div
        className={cn(
          "pointer-events-none absolute left-1/2 top-1/2 rounded-full border border-[var(--border-strong)]",
          compact ? "h-[220px] w-[300px]" : "h-[330px] w-[460px]",
        )}
        style={{ transform: "translate(-50%, -50%) rotate(-14deg)", opacity: 0.55 }}
        aria-hidden="true"
      >
        <span
          className="absolute -top-[5px] left-[22%] h-2.5 w-2.5 rounded-full"
          style={{ background: "var(--primary-3)", boxShadow: "0 0 14px var(--glow)" }}
        />
        <span
          className="absolute -bottom-[4px] right-[18%] h-2 w-2 rounded-full"
          style={{ background: "var(--electric)", boxShadow: "0 0 12px var(--electric)" }}
        />
      </div>
      {/* orbita 2 */}
      <div
        className={cn(
          "pointer-events-none absolute left-1/2 top-1/2 rounded-full border border-dashed",
          compact ? "h-[280px] w-[340px]" : "h-[420px] w-[540px]",
        )}
        style={{
          transform: "translate(-50%, -50%) rotate(22deg)",
          borderColor: "var(--border)",
          opacity: 0.7,
        }}
        aria-hidden="true"
      >
        <span
          className="absolute left-[8%] top-[16%] h-1.5 w-1.5 rounded-full"
          style={{ background: "var(--pink)", boxShadow: "0 0 10px var(--pink)" }}
        />
      </div>

      {/* postać + kula */}
      <div className="relative z-10">
        {showHood ? (
          <div
            className={cn(
              "pointer-events-none absolute left-1/2 -translate-x-1/2",
              compact ? "-bottom-4 h-[230px] w-[220px]" : "-bottom-10 h-[360px] w-[344px]",
              state === "listening" ? "float-slow" : "",
            )}
            aria-hidden="true"
          >
            <ShadowHood className="h-full w-full drop-shadow-[0_18px_40px_rgba(0,0,0,.6)]" />
          </div>
        ) : null}

        <button
          type="button"
          onClick={onOrbClick}
          disabled={!onOrbClick}
          aria-label={onOrbClick ? "Przełącz nasłuch" : "SHADOW AI"}
          className={cn(
            "relative z-10 block rounded-full transition-transform",
            onOrbClick ? "cursor-pointer hover:scale-[1.03] active:scale-[0.98]" : "cursor-default",
            state === "listening" ? "scale-[1.04]" : "",
          )}
        >
          <ShadowOrb size={compact ? 150 : 210} emblem={state !== "speaking"} />
          {active ? (
            <span
              className="absolute inset-[6%] rounded-full"
              style={{
                boxShadow: "0 0 0 2px var(--primary-3), 0 0 42px 6px var(--glow)",
                animation: "ping-soft 1.8s ease-out infinite",
              }}
              aria-hidden="true"
            />
          ) : null}
        </button>
      </div>

      {/* etykieta stanu + fala */}
      <div className="relative z-10 mt-3 flex flex-col items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[rgba(6,5,14,.66)] px-3.5 py-1.5 backdrop-blur">
          <span className={cn("pulse-dot", !active && "off")} aria-hidden="true" />
          <span className="font-ui text-[12px] font-bold uppercase tracking-[0.18em] text-[var(--text)]">
            {STATE_LABEL[state]}
          </span>
        </div>
        {!compact ? (
          <Waveform bars={34} active={active} className="mt-1 h-10 opacity-90" />
        ) : null}
      </div>

      {state === "thinking" ? (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[rgba(4,3,10,.38)] backdrop-blur-[2px]">
          <div className="flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[rgba(8,6,18,.85)] px-4 py-2 text-xs font-semibold text-[var(--text)]">
            <span className="typing-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            SHADOW analizuje…
          </div>
        </div>
      ) : null}
    </div>
  );
}
