import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import type { AvatarVisualState } from "./ShadowAvatarCanvas";

/**
 * Animowany portret w rozmowie głosowej:
 * - przed włączeniem rozmowy (active=false): robot AI (delikatnie oddycha),
 * - po włączeniu (active=true): robot rozpada się na cząsteczki i przemienia w człowieka,
 * - potem postać żyje: oddycha, unosi się, a wokół niej krążą cząsteczki i bije aura,
 *   której tempo zależy od stanu rozmowy (nasłuch / myślenie / mowa).
 * Warstwy: voice-robot.jpg → voice-transform.jpg → voice-shadow.jpg + cząsteczki (canvas).
 */

interface VoiceTransformFxProps {
  active: boolean;
  state?: AvatarVisualState;
  onToggle?: () => void;
  className?: string;
  label?: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  ph: number;
}

interface OrbitDot {
  ang: number;
  spd: number;
  rx: number;
  ry: number;
  r: number;
  a: number;
  ph: number;
  rgb: string;
}

interface Pulse {
  t: number;
  dur: number;
  a: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Tempo animacji cząsteczek zależne od stanu rozmowy. */
const STATE_SPEED: Record<AvatarVisualState, number> = {
  idle: 0.6,
  listening: 1.25,
  thinking: 0.85,
  speaking: 2.1,
};

export function VoiceTransformFx({
  active,
  state = "idle",
  onToggle,
  className,
  label,
}: VoiceTransformFxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<AvatarVisualState>(state);
  const burstRef = useRef(0);

  useEffect(() => {
    if (state !== stateRef.current) burstRef.current = 1;
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let speed = STATE_SPEED[stateRef.current] ?? 1;

    const layout = () => {
      const rect = wrap.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    layout();

    // Cząsteczki wznoszące się po bokach postaci
    const parts: Spark[] = [];
    for (let i = 0; i < 70; i++) {
      const side = Math.random() < 0.5 ? rnd(0.04, 0.4) : rnd(0.6, 0.96);
      parts.push({
        x: side,
        y: rnd(0.1, 1),
        vx: rnd(-0.025, 0.025),
        vy: rnd(-0.09, -0.03),
        r: rnd(0.6, 2.2),
        a: rnd(0.25, 0.9),
        ph: rnd(0, Math.PI * 2),
      });
    }

    // Cząsteczki krążące wokół postaci (elipsy)
    const orbits: OrbitDot[] = [];
    for (let i = 0; i < 64; i++) {
      orbits.push({
        ang: rnd(0, Math.PI * 2),
        spd: rnd(0.5, 1.7) * (Math.random() < 0.5 ? 1 : -1),
        rx: rnd(0.32, 0.52),
        ry: rnd(0.1, 0.24),
        r: rnd(0.6, 1.9),
        a: rnd(0.35, 0.95),
        ph: rnd(0, Math.PI * 2),
        rgb: Math.random() < 0.4 ? "255,214,255" : Math.random() < 0.5 ? "214,150,255" : "176,120,255",
      });
    }

    // Fale aury rozchodzące się od postaci (gdy mówi / słucha)
    const pulses: Pulse[] = [];

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      const target = STATE_SPEED[st] ?? 1;
      speed += (target - speed) * Math.min(1, dt * 4);
      // chwilowe przyspieszenie po zmianie stanu (np. start mowy)
      burstRef.current = Math.max(0, burstRef.current - dt * 1.8);
      const sp = speed + burstRef.current * 2.2;
      time += dt * sp;

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.46;

      // 1. Aura / poświata wokół postaci — bije szybciej, gdy SHADOW mówi
      const beat = 0.5 + 0.5 * Math.sin(time * (st === "speaking" ? 7 : st === "thinking" ? 3.2 : 2.2));
      const auraR = Math.min(w, h) * (st === "speaking" ? 0.4 + 0.06 * beat : 0.36 + 0.035 * beat);
      const auraA = (st === "speaking" ? 0.42 : st === "listening" ? 0.3 : 0.22) * (0.7 + 0.3 * beat);
      const grad = ctx.createRadialGradient(cx, cy, auraR * 0.15, cx, cy, auraR);
      grad.addColorStop(0, `rgba(216,150,255,${(auraA * 0.85).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(168,85,247,${(auraA * 0.35).toFixed(3)})`);
      grad.addColorStop(1, "rgba(124,58,237,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Fale aury (speaking: częste, listening: rzadkie)
      const wantPulse = st === "speaking" ? 0.32 : st === "listening" ? 0.9 : 0;
      if (wantPulse > 0) {
        pulses.push({ t: 0, dur: st === "speaking" ? 1.1 : 1.7, a: st === "speaking" ? 0.75 : 0.5 });
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += dt / p.dur;
        if (p.t >= 1) {
          pulses.splice(i, 1);
          continue;
        }
        const r = Math.min(w, h) * (0.24 + 0.32 * p.t);
        const alpha = p.a * (1 - p.t) * (1 - p.t);
        ctx.beginPath();
        ctx.strokeStyle = `rgba(226,170,255,${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6 + (1 - p.t) * 1.4;
        ctx.ellipse(cx, cy, r * 0.86, r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (pulses.length > 24) pulses.splice(0, pulses.length - 24);

      // 3. Cząsteczki na orbitach wokół postaci
      for (const o of orbits) {
        o.ang += dt * o.spd * sp * 0.9;
        const lift = 0.05 * Math.sin(time * 0.7 + o.ph);
        const px = cx + Math.cos(o.ang) * o.rx * w;
        const py = cy + Math.sin(o.ang) * o.ry * h + lift * h;
        const depth = 0.55 + 0.45 * Math.sin(o.ang + Math.PI / 2);
        const tw = 0.55 + 0.45 * Math.sin(time * (st === "speaking" ? 6 : 2.6) + o.ph);
        const alpha = o.a * depth * tw * (st === "thinking" ? 0.55 : 1);
        if (alpha <= 0.01) continue;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${o.rgb},${alpha.toFixed(3)})`;
        ctx.shadowColor = "rgba(200,120,255,0.9)";
        ctx.shadowBlur = 7;
        ctx.arc(px, py, o.r * (0.7 + 0.5 * depth), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // 4. Iskry wznoszące się po bokach
      for (const p of parts) {
        p.x += p.vx * dt * sp;
        p.y += p.vy * dt * sp;
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random() < 0.5 ? rnd(0.04, 0.4) : rnd(0.6, 0.96);
        }
        const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 2.2 + p.ph));
        ctx.beginPath();
        ctx.fillStyle = `rgba(226,170,255,${(p.a * tw).toFixed(3)})`;
        ctx.shadowColor = "rgba(200,120,255,0.9)";
        ctx.shadowBlur = 8;
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const ro = new ResizeObserver(layout);
    ro.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active]);

  return (
    <div
      ref={wrapRef}
      className={cn("voice-fx", active && "is-active", onToggle && "is-clickable", className)}
      data-state={active ? state : "idle"}
      onClick={onToggle}
      role={onToggle ? "button" : undefined}
      tabIndex={onToggle ? 0 : undefined}
      aria-label={label}
      onKeyDown={(e) => {
        if (onToggle && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <img className="voice-fx-layer voice-fx-robot" src="/assets/voice-robot.jpg" alt="" draggable={false} />
      <img className="voice-fx-layer voice-fx-mid" src="/assets/voice-transform.jpg" alt="" draggable={false} />
      <img className="voice-fx-layer voice-fx-human" src="/assets/voice-shadow.jpg" alt="" draggable={false} />
      {active ? <canvas ref={canvasRef} className="voice-fx-canvas" aria-hidden="true" /> : null}
      <span className="voice-fx-ring" aria-hidden="true" />
    </div>
  );
}
