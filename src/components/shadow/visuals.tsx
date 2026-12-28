import { useId } from "react";
import { cn } from "@/lib/cn";
import { ShadowEmblem } from "@/components/ShadowEmblem";

/** Animowana holograficzna kula SHADOW (czysty CSS/SVG — bez zewnętrznych zasobów). */
export function ShadowOrb({
  size = 180,
  className,
  emblem = true,
}: {
  size?: number;
  className?: string;
  emblem?: boolean;
}) {
  return (
    <div
      className={cn("relative shrink-0 select-none", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div
        className="absolute inset-[-22%] rounded-full opacity-75 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--glow), transparent 66%)" }}
      />
      <div
        className="spin-slow absolute inset-[6%] rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, var(--primary-3) 55deg, transparent 125deg, var(--electric) 205deg, transparent 280deg, var(--primary) 345deg, transparent 360deg)",
          filter: "blur(7px)",
          opacity: 0.9,
        }}
      />
      <div
        className="absolute inset-[13%] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 34% 28%, rgba(255,255,255,.92) 0%, var(--primary-3) 9%, var(--primary) 38%, var(--primary-2) 62%, #170b2e 86%, #0a0616 100%)",
          boxShadow:
            "inset -16px -20px 50px rgba(0,0,0,.72), inset 10px 12px 30px rgba(255,255,255,.16), 0 0 60px var(--glow)",
        }}
      />
      <div
        className="absolute inset-[20%] rounded-full opacity-70"
        style={{
          background:
            "conic-gradient(from 220deg, transparent, rgba(255,255,255,.55) 10%, transparent 26%, transparent 58%, rgba(56,189,248,.75) 72%, transparent 88%)",
          mixBlendMode: "screen",
          filter: "blur(2px)",
        }}
      />
      <svg
        viewBox="0 0 200 200"
        className="spin-slow absolute inset-0 h-full w-full"
        style={{ animationDuration: "26s", animationDirection: "reverse" }}
      >
        <circle cx="100" cy="100" r="93" fill="none" stroke="var(--primary-3)" strokeOpacity=".55" strokeWidth="1" strokeDasharray="2 7" />
        <circle cx="100" cy="100" r="84" fill="none" stroke="var(--electric)" strokeOpacity=".3" strokeWidth="1" />
        <circle cx="100" cy="7" r="3" fill="var(--electric)" />
        <circle cx="193" cy="100" r="2.2" fill="var(--primary-3)" />
        <circle cx="100" cy="193" r="2.5" fill="var(--primary)" />
      </svg>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" style={{ animation: "spin 18s linear infinite" }}>
        <circle cx="100" cy="100" r="76" fill="none" stroke="var(--primary-3)" strokeOpacity=".35" strokeWidth="1" strokeDasharray="40 20 6 20" />
      </svg>
      {emblem ? (
        <div className="absolute inset-[31%] grid place-items-center opacity-95">
          <ShadowEmblem className="h-full w-full drop-shadow-[0_0_14px_var(--glow)]" />
        </div>
      ) : null}
    </div>
  );
}

/** Postać SHADOW w kapturze — motyw identyfikacyjny (SVG). */
export function ShadowHood({ className, eyes = true }: { className?: string; eyes?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const halo = `hoodHalo-${uid}`;
  const body = `hoodBody-${uid}`;
  const rim = `hoodRim-${uid}`;
  const voidGrad = `hoodVoid-${uid}`;
  const eyeGlow = `eyeGlow-${uid}`;
  return (
    <svg viewBox="0 0 420 440" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={halo} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity=".55" />
          <stop offset="55%" stopColor="var(--primary)" stopOpacity=".16" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={body} x1="80" y1="60" x2="340" y2="430" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3d2c6e" />
          <stop offset="35%" stopColor="#1a1233" />
          <stop offset="100%" stopColor="#07060f" />
        </linearGradient>
        <linearGradient id={rim} x1="90" y1="80" x2="330" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--primary-3)" />
          <stop offset="50%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--electric)" />
        </linearGradient>
        <radialGradient id={voidGrad} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#05040b" />
          <stop offset="70%" stopColor="#0a0716" />
          <stop offset="100%" stopColor="#1a1033" />
        </radialGradient>
        <filter id={eyeGlow} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="4.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="210" cy="190" r="196" fill={`url(#${halo})`} />
      <circle cx="210" cy="190" r="152" fill="none" stroke={`url(#${rim})`} strokeOpacity=".42" strokeWidth="1.5" strokeDasharray="3 9" />
      <circle cx="210" cy="190" r="126" fill="none" stroke={`url(#${rim})`} strokeOpacity=".28" strokeWidth="1" />
      <path
        d="M46 440 C56 360 116 318 170 300 L210 324 L250 300 C304 318 364 360 374 440 Z"
        fill={`url(#${body})`}
        stroke={`url(#${rim})`}
        strokeOpacity=".5"
        strokeWidth="2"
      />
      <path
        d="M112 445 C88 372 102 262 150 190 C172 154 192 128 210 112 C228 128 248 154 270 190 C318 262 332 372 308 445 Z"
        fill={`url(#${body})`}
        stroke={`url(#${rim})`}
        strokeOpacity=".7"
        strokeWidth="2.4"
      />
      <path
        d="M160 420 C146 350 158 268 186 212 C196 190 204 176 210 168 C216 176 224 190 234 212 C262 268 274 350 260 420 C246 378 234 350 210 344 C186 350 174 378 160 420 Z"
        fill={`url(#${voidGrad})`}
        stroke={`url(#${rim})`}
        strokeOpacity=".3"
        strokeWidth="1.4"
      />
      {eyes ? (
        <>
          <path d="M181 246 L202 254 L196 266 L185 262 Z" fill="#eedcff" filter={`url(#${eyeGlow})`} />
          <path d="M239 246 L218 254 L224 266 L235 262 Z" fill="#eedcff" filter={`url(#${eyeGlow})`} />
        </>
      ) : null}
      <path d="M210 374 L227 403 L193 403 Z" fill="none" stroke={`url(#${rim})`} strokeWidth="2" strokeLinejoin="round" opacity=".8" />
      <path d="M210 386 L217.5 398 L202.5 398 Z" fill="var(--primary-3)" opacity=".9" />
    </svg>
  );
}

/** Dekoracyjne fale dźwiękowe (CSS). */
export function Waveform({
  bars = 28,
  active = true,
  className,
}: {
  bars?: number;
  active?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("wave", className)} aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <i
          key={i}
          style={{
            height: `${30 + 65 * Math.abs(Math.sin(i * 1.7 + 0.4))}%`,
            animationDelay: `${(i % 9) * 0.09}s`,
            animationPlayState: active ? "running" : "paused",
            opacity: active ? undefined : 0.5,
          }}
        />
      ))}
    </div>
  );
}

/** Prosty wykres liniowy (SVG) dla danych mining. */
export function Sparkline({
  values,
  height = 64,
  max,
  className,
}: {
  values: number[];
  height?: number;
  max?: number;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const W = 240;
  const H = 64;
  const pad = 4;
  const clean = values.length ? values : [0];
  const top = max ?? Math.max(...clean, 0.0001);
  const stepX = clean.length > 1 ? (W - pad * 2) / (clean.length - 1) : 0;
  const points = clean.map((v, i) => {
    const x = pad + (clean.length > 1 ? i * stepX : (W - pad * 2) / 2);
    const y = H - pad - (Math.max(0, v) / (top || 1)) * (H - pad * 2);
    return [x, y] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${H} L${points[0][0].toFixed(1)} ${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height }} className={cn("sparkline", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`sp-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--green)" stopOpacity=".35" />
          <stop offset="100%" stopColor="var(--green)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`sp-line-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--electric)" />
          <stop offset="100%" stopColor="var(--green)" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-fill-${uid})`} />
      <path d={line} fill="none" stroke={`url(#sp-line-${uid})`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
