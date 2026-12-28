import { useEffect, useState } from "react";

/** Wersja i rozmiar APK z backendu (/api/apk/version + nagłówek content-length z /api/apk/download). */
export interface ApkInfo {
  version: string | null;
  sizeMb: number | null;
  /** Np. „APK 1.5.2 • 104 MB” albo null, gdy backend nie odpowiedział. */
  label: string | null;
}

const TTL_MS = 10 * 60 * 1000;
let cache: { version: string | null; sizeMb: number | null; at: number } | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function snapshot(): { version: string | null; sizeMb: number | null } {
  return { version: cache?.version ?? null, sizeMb: cache?.sizeMb ?? null };
}

function makeLabel(version: string | null, sizeMb: number | null): string | null {
  if (version && sizeMb) return `APK ${version} • ${sizeMb} MB`;
  if (version) return `APK ${version}`;
  if (sizeMb) return `APK • ${sizeMb} MB`;
  return null;
}

function load(force = false): Promise<void> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return Promise.resolve();
  if (inflight) return inflight;
  inflight = (async () => {
    let version: string | null = null;
    let sizeMb: number | null = null;
    try {
      const res = await fetch("/api/apk/version", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { version_name?: unknown };
        if (d && d.version_name) version = String(d.version_name);
      }
    } catch {
      /* brak sieci — spróbujemy przy następnym wejściu */
    }
    try {
      const h = await fetch("/api/apk/download", { method: "HEAD", cache: "no-store" });
      const len = Number(h.headers.get("content-length") || 0);
      // MB dziesiętne (1 MB = 1 000 000 B), tak jak podaje backend i strona apki.html
      if (h.ok && len > 0) sizeMb = Math.max(1, Math.round(len / 1_000_000));
    } catch {
      /* ignore */
    }
    if (version || sizeMb) cache = { version, sizeMb, at: Date.now() };
    inflight = null;
    listeners.forEach((l) => l());
  })();
  return inflight;
}

export function useApkInfo(): ApkInfo {
  const [snap, setSnap] = useState(snapshot);
  useEffect(() => {
    const update = () => setSnap(snapshot());
    listeners.add(update);
    update();
    void load();
    const t = window.setInterval(() => void load(true), TTL_MS);
    return () => {
      listeners.delete(update);
      window.clearInterval(t);
    };
  }, []);
  return { ...snap, label: makeLabel(snap.version, snap.sizeMb) };
}
