import { useEffect, useRef, useState } from "react";

/**
 * Detektor klaśnięć (Web Audio API + mikrofon).
 * 1 klaśnięcie → onSingle (po oknie 0,62 s bez drugiego klaśnięcia)
 * 2 klaśnięcia → onDouble (drugie w ciągu 0,62 s)
 * Wymaga zgody na mikrofon. Klaśnięcia to krótkie, ostre szczyty głośności.
 */

export type ClapStatus = "off" | "starting" | "on" | "denied" | "unsupported";

interface ClapOptions {
  enabled: boolean;
  onSingle: () => void;
  onDouble: () => void;
}

export function useClapDetector(opts: ClapOptions): ClapStatus {
  const { enabled } = opts;
  const cbRef = useRef(opts);
  cbRef.current = opts;
  const [status, setStatus] = useState<ClapStatus>("off");

  useEffect(() => {
    if (!enabled) {
      setStatus("off");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) {
      setStatus("unsupported");
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let singleTimer: number | null = null;
    let wake: (() => void) | null = null;
    let lastClapAt = 0;
    let armed = true;
    let pendingFirst = false;

    const CLAP = 0.35; // próg szczytu głośności klaśnięcia
    const REARM = 0.06; // poziom, poniżej którego mikrofon znów jest gotowy
    const MIN_GAP = 0.16; // minimalny odstęp między klaśnięciami (s)
    const DOUBLE_WINDOW = 0.62; // okno na drugie klaśnięcie (s)

    setStatus("starting");

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch {
        if (!cancelled) setStatus("denied");
        return;
      }
      if (cancelled) {
        try {
          stream.getTracks().forEach((t) => t.stop());
        } catch {
          /* ignore */
        }
        return;
      }
      try {
        ctx = new AC();
        await ctx.resume();
      } catch {
        /* ignore */
      }
      const context = ctx;
      if (!context) return;
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      if (!cancelled) setStatus("on");

      // Przeglądarka może na starcie trzymać AudioContext w stanie „suspended” —
      // wznawiamy przy pierwszym kliknięciu/dotknięciu i cyklicznie w pętli.
      const wakeFn = () => {
        if (context.state === "suspended") void context.resume().catch(() => undefined);
      };
      wake = wakeFn;
      document.addEventListener("pointerdown", wakeFn);
      document.addEventListener("keydown", wakeFn);
      window.addEventListener("touchstart", wakeFn, { passive: true });
      let frameCount = 0;

      const tick = () => {
        if (cancelled) return;
        frameCount += 1;
        if (frameCount % 45 === 0) wakeFn();
        analyser.getFloatTimeDomainData(buf);
        let peak = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = Math.abs(buf[i]);
          if (v > peak) peak = v;
        }
        const now = performance.now() / 1000;
        if (peak > CLAP && armed && now - lastClapAt > MIN_GAP) {
          armed = false;
          const gap = now - lastClapAt;
          lastClapAt = now;
          if (pendingFirst && gap <= DOUBLE_WINDOW) {
            pendingFirst = false;
            if (singleTimer !== null) {
              window.clearTimeout(singleTimer);
              singleTimer = null;
            }
            cbRef.current.onDouble();
          } else {
            pendingFirst = true;
            if (singleTimer !== null) window.clearTimeout(singleTimer);
            singleTimer = window.setTimeout(() => {
              singleTimer = null;
              pendingFirst = false;
              cbRef.current.onSingle();
            }, DOUBLE_WINDOW * 1000);
          }
        } else if (!armed && peak < REARM) {
          armed = true;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (wake) {
        document.removeEventListener("pointerdown", wake);
        document.removeEventListener("keydown", wake);
        window.removeEventListener("touchstart", wake);
      }
      if (singleTimer !== null) window.clearTimeout(singleTimer);
      try {
        stream?.getTracks().forEach((t) => t.stop());
      } catch {
        /* ignore */
      }
      try {
        void ctx?.close();
      } catch {
        /* ignore */
      }
    };
  }, [enabled]);

  return status;
}
