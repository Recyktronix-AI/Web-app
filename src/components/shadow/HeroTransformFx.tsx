import { useEffect, useRef } from "react";

/**
 * Animowany hero po zalogowaniu:
 * 1) monitor jest pusty — widać tylko dłoń robota dotykającą ekranu,
 * 2) z punktu dotyku tryska energia, cząsteczki szybko budują całą postać,
 *    a wokół postaci obraca się wir cząsteczek, który zwija się do środka,
 * 3) postać się trzyma, potem rozpływa się i cykl startuje od nowa.
 * Grafiki: /assets/hero-transform-empty.jpg (pusty ekran) i /assets/hero-transform.jpg (zbudowana postać).
 */

const IMG_W = 1392;
const IMG_H = 752;
const IMG_POS_Y = 0.42; // musi zgadzać się z object-position w CSS
const TOUCH_X = 0.565; // punkt dotyku w współrzędnych obrazu (0–1)
const TOUCH_Y = 0.445;
const CHAR_CX = 0.45; // środek postaci (oś obrotu wiru) — zgodny z hero-transform.jpg
const CHAR_CY = 0.55;
// obszar próbkowania postaci z obrazu (0–1)
const SAMPLE_X0 = 0.18;
const SAMPLE_X1 = 0.8;
const SAMPLE_Y0 = 0.08;
const SAMPLE_Y1 = 0.99;

const BUILD = 3.0; // szybkie budowanie postaci (s)
const HOLD = 3.4; // postać gotowa (s)
const DISSOLVE = 1.5; // rozpływanie (s)
const CYCLE = BUILD + HOLD + DISSOLVE;
const DOT_LIFE = 0.5; // czas lotu pojedynczej cząsteczki do celu (s)
const SPIN = 1.15; // obrót cząsteczek wokół postaci w fazie budowania (rad)

interface Dot {
  tx: number;
  ty: number;
  r: number;
  a: number;
  delay: number;
  from: number;
  ph: number;
  rgb: string;
}

interface Stream {
  tx: number;
  ty: number;
  r: number;
  a: number;
  ph: number;
  cx: number;
  cy: number;
  t: number;
  dur: number;
}

/** Cząsteczka wiru obracającego się wokół budowanej postaci. */
interface Orbit {
  ang: number;
  spd: number;
  r0: number; // promień startowy (wielokrotność promienia postaci)
  r1: number; // promień końcowy
  delay: number;
  r: number;
  a: number;
  ph: number;
  rgb: string;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export function HeroTransformFx() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flareRef = useRef<HTMLSpanElement | null>(null);
  const emptyRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const flare = flareRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let touchX = 0;
    let touchY = 0;
    let charX = 0;
    let charY = 0;
    let charR = 0;
    let ox = 0;
    let oy = 0;
    let dw = 0;
    let dh = 0;

    const layout = () => {
      const rect = wrap.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // położenie obrazu przy object-fit: cover + object-position: center 42%
      const scale = Math.max(w / IMG_W, h / IMG_H);
      dw = IMG_W * scale;
      dh = IMG_H * scale;
      ox = (w - dw) / 2;
      oy = (h - dh) * IMG_POS_Y;
      touchX = ox + TOUCH_X * dw;
      touchY = oy + TOUCH_Y * dh;
      charX = ox + CHAR_CX * dw;
      charY = oy + CHAR_CY * dh;
      charR = 0.21 * dh;
      if (flare) {
        flare.style.left = `${touchX}px`;
        flare.style.top = `${touchY}px`;
      }
    };
    layout();

    // Drobinki, z których zbudowana jest postać — próbkowane z gotowego obrazu
    const dots: Dot[] = [];
    let sampled = false;

    // Strumienie lecące stale z punktu dotyku w stronę postaci
    const streams: Stream[] = [];
    for (let i = 0; i < 44; i++) {
      streams.push({
        tx: rnd(SAMPLE_X0, SAMPLE_X1),
        ty: rnd(SAMPLE_Y0, SAMPLE_Y1),
        r: rnd(0.8, 2.2),
        a: rnd(0.45, 1),
        ph: rnd(0, Math.PI * 2),
        cx: rnd(-0.16, 0.12),
        cy: rnd(-0.22, 0.22),
        t: rnd(0, 1),
        dur: rnd(1.3, 2.8),
      });
    }

    // Wir wokół postaci — obraca się coraz szybciej i zwija do środka
    const orbits: Orbit[] = [];
    for (let i = 0; i < 170; i++) {
      orbits.push({
        ang: rnd(0, Math.PI * 2),
        spd: rnd(1.5, 3.4),
        r0: rnd(1.25, 2.05),
        r1: rnd(0.62, 1.05),
        delay: rnd(0, 0.4),
        r: rnd(0.7, 1.9),
        a: rnd(0.45, 1),
        ph: rnd(0, Math.PI * 2),
        rgb: Math.random() < 0.35 ? "255,214,255" : Math.random() < 0.5 ? "214,150,255" : "176,120,255",
      });
    }

    // Iskry wybuchające w punkcie dotyku
    interface Spark {
      ang: number;
      dist: number;
      r: number;
      a: number;
      t: number;
      dur: number;
    }
    const sparks: Spark[] = [];
    for (let i = 0; i < 34; i++) {
      sparks.push({
        ang: rnd(0, Math.PI * 2),
        dist: rnd(0.04, 0.15),
        r: rnd(0.6, 1.9),
        a: rnd(0.45, 1),
        t: rnd(0, 1),
        dur: rnd(0.7, 1.6),
      });
    }

    // Próbkowanie obrazu z postacią (mały offscreen, próg jasności)
    const probe = new Image();
    probe.decoding = "async";
    probe.onload = () => {
      const sw = 210;
      const sh = 114;
      const off = document.createElement("canvas");
      off.width = sw;
      off.height = sh;
      const octx = off.getContext("2d");
      if (!octx) return;
      octx.drawImage(probe, 0, 0, sw, sh);
      let data: Uint8ClampedArray;
      try {
        data = octx.getImageData(0, 0, sw, sh).data;
      } catch {
        return;
      }
      for (let y = 0; y < sh; y++) {
        const fy = y / sh;
        if (fy < SAMPLE_Y0 || fy > SAMPLE_Y1) continue;
        for (let x = 0; x < sw; x++) {
          const fx = x / sw;
          if (fx < SAMPLE_X0 || fx > SAMPLE_X1) continue;
          const i = (y * sw + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum < 72) continue;
          if (Math.random() > 0.78) continue;
          if (dots.length >= 2600) break;
          dots.push({
            tx: fx,
            ty: fy,
            r: rnd(0.6, 1.5),
            a: rnd(0.5, 1),
            delay: rnd(0, 0.55),
            from: rnd(0.35, 1.05),
            ph: rnd(0, Math.PI * 2),
            rgb: `${r},${g},${b}`,
          });
        }
      }
      sampled = dots.length > 0;
    };
    probe.src = "/assets/hero-transform.jpg";

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let time = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      ctx.clearRect(0, 0, w, h);

      const t = time % CYCLE;
      let p: number;
      let emptyA: number;
      let dis = 0;
      if (t < BUILD) {
        p = t / BUILD;
        emptyA = Math.max(0, 1 - Math.pow(p, 3.2));
      } else if (t < BUILD + HOLD) {
        p = 1;
        emptyA = 0;
      } else {
        p = 1;
        dis = (t - BUILD - HOLD) / DISSOLVE;
        emptyA = clamp(dis * dis, 0, 1);
      }
      if (emptyRef.current) emptyRef.current.style.opacity = emptyA.toFixed(3);
      const buildFade = dis > 0 ? Math.max(0, 1 - dis * 1.15) : 1;

      // 1. Drobinki budujące całą postać — startują z punktu dotyku i wirują wokół środka
      if (sampled) {
        for (const d of dots) {
          const start = d.delay * BUILD;
          const l = clamp((t - start) / DOT_LIFE, 0, 1);
          if (l <= 0) continue;
          if (dis >= 1) continue;
          const e = 1 - Math.pow(1 - l, 3);
          const ix = d.tx + (TOUCH_X - d.tx) * (1 - e) * d.from;
          const iy = d.ty + (TOUCH_Y - d.ty) * (1 - e) * d.from;
          // obrót wokół środka postaci — zwalnia do zera, gdy cząsteczka trafia na miejsce
          const ang = (1 - e) * SPIN;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const dx = (ix - CHAR_CX) * dw;
          const dy = (iy - CHAR_CY) * dh;
          const px = charX + dx * ca - dy * sa;
          const py = charY + dx * sa + dy * ca;
          let alpha = d.a * Math.min(1, l * 2.2) * (0.72 + 0.28 * Math.sin(time * 4 + d.ph)) * buildFade;
          if (alpha <= 0.01) continue;
          ctx.beginPath();
          ctx.fillStyle = `rgba(${d.rgb},${alpha.toFixed(3)})`;
          ctx.arc(px, py, d.r * (0.6 + 0.4 * e), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Wir cząsteczek obracający się wokół postaci (faza budowania)
      const swirlA = t < BUILD ? Math.min(1, p * 5) * Math.min(1, (1 - p) * 9) : 0;
      if (swirlA > 0.01) {
        for (const o of orbits) {
          const ol = clamp((t - o.delay * BUILD) / (BUILD * 0.82), 0, 1);
          if (ol <= 0) continue;
          const oe = 1 - Math.pow(1 - ol, 2);
          const rr = (o.r0 + (o.r1 - o.r0) * oe) * charR;
          const ang = o.ang + o.spd * time * (0.6 + oe * 0.9);
          const squish = 0.42 + 0.14 * Math.sin(ang * 2 + o.ph);
          const px = charX + Math.cos(ang) * rr;
          const py = charY + Math.sin(ang) * rr * (0.72 + squish * 0.3);
          const alpha = o.a * Math.min(1, ol * 4) * swirlA * (0.65 + 0.35 * Math.sin(time * 9 + o.ph));
          if (alpha <= 0.01) continue;
          ctx.beginPath();
          ctx.fillStyle = `rgba(${o.rgb},${alpha.toFixed(3)})`;
          ctx.shadowColor = "rgba(200,120,255,0.9)";
          ctx.shadowBlur = 7;
          ctx.arc(px, py, o.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      }

      // 3. Strumienie z punktu dotyku ( tylko w fazie budowania )
      const streamA = p > 0 && p < 1 ? Math.min(1, p * 8) * Math.min(1, (1 - p) * 8) : 0;
      for (const s of streams) {
        s.t += dt / s.dur;
        if (s.t > 1) {
          s.t -= 1;
          s.tx = rnd(SAMPLE_X0, SAMPLE_X1);
          s.ty = rnd(SAMPLE_Y0, SAMPLE_Y1);
          s.cx = rnd(-0.16, 0.12);
          s.cy = rnd(-0.22, 0.22);
        }
        if (streamA <= 0.01) continue;
        const ex = ox + s.tx * dw;
        const ey = oy + s.ty * dh;
        const mx = (touchX + ex) / 2 + s.cx * w;
        const my = (touchY + ey) / 2 + s.cy * h;
        const u = 1 - s.t;
        const px = u * u * touchX + 2 * u * s.t * mx + s.t * s.t * ex;
        const py = u * u * touchY + 2 * u * s.t * my + s.t * s.t * ey;
        const alpha = Math.pow(Math.sin(Math.PI * s.t), 0.7) * s.a * streamA;
        ctx.beginPath();
        ctx.fillStyle = `rgba(246,176,255,${alpha.toFixed(3)})`;
        ctx.shadowColor = "rgba(255,120,240,0.9)";
        ctx.shadowBlur = 10;
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 4. Iskry w punkcie dotyku
      const sparkA = t > BUILD + HOLD ? Math.max(0, 1 - dis * 1.4) : 1;
      for (const s of sparks) {
        s.t += dt / s.dur;
        if (s.t > 1) {
          s.t -= 1;
          s.ang = rnd(0, Math.PI * 2);
          s.dist = rnd(0.04, 0.15);
          s.r = rnd(0.6, 1.9);
        }
        const px = touchX + Math.cos(s.ang) * s.dist * w * s.t;
        const py = touchY + Math.sin(s.ang) * s.dist * h * s.t;
        const alpha = (1 - s.t) * s.a * sparkA;
        if (alpha <= 0.01) continue;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,230,255,${alpha.toFixed(3)})`;
        ctx.shadowColor = "rgba(255,180,255,0.9)";
        ctx.shadowBlur = 8;
        ctx.arc(px, py, s.r * (1 - s.t * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 5. Delikatny pył wokół gotowej postaci (kołysze się i lśni)
      if (t >= BUILD && dis < 1 && sampled) {
        const calmA = (t < BUILD + HOLD ? 1 : Math.max(0, 1 - dis * 1.3)) * Math.min(1, (t - BUILD) * 2);
        for (let i = 0; i < 26; i++) {
          const d = orbits[i * 5];
          if (!d) continue;
          const ang = d.ang + time * 0.35 + d.ph;
          const rr = charR * (1.05 + 0.35 * Math.sin(time * 0.8 + d.ph));
          const px = charX + Math.cos(ang) * rr;
          const py = charY + Math.sin(ang) * rr * 0.8;
          const alpha = 0.55 * calmA * (0.5 + 0.5 * Math.sin(time * 2.4 + d.ph));
          if (alpha <= 0.01) continue;
          ctx.beginPath();
          ctx.fillStyle = `rgba(${d.rgb},${alpha.toFixed(3)})`;
          ctx.arc(px, py, d.r * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(layout);
    ro.observe(wrap);
    if (reduce) {
      // bez animacji: od razu gotowa postać, pusty ekran ukryty
      if (emptyRef.current) emptyRef.current.style.opacity = "0";
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero-fx" aria-hidden="true">
      <img
        className="hero-fx-img"
        src="/assets/hero-transform.jpg"
        alt=""
        draggable={false}
      />
      <img
        ref={emptyRef}
        className="hero-fx-img hero-fx-empty"
        src="/assets/hero-transform-empty.jpg"
        alt=""
        draggable={false}
      />
      <canvas ref={canvasRef} className="hero-fx-canvas" />
      <span ref={flareRef} className="hero-fx-flare" />
      <span className="hero-fx-scan" />
    </div>
  );
}
