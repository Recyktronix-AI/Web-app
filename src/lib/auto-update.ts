import { toast } from "sonner";

/**
 * Auto-aktualizacja strony po każdym wdrożeniu nowej wersji.
 * Co 45 s (oraz po powrocie do karty) sprawdza index.html: jeśli wskazuje inne
 * pliki /assets/index-*.js niż załadowane, czyści cache + service worker i przeładowuje stronę.
 */

const PREF_KEY = "shadow_auto_update_v1";

/** Czy auto-aktualizacja jest włączona (domyślnie tak; "0" = wyłączona w tej przeglądarce). */
export function isAutoUpdateEnabled(): boolean {
  try {
    return window.localStorage.getItem(PREF_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Włącz / wyłącz auto-aktualizację. Działa od razu, bez przeładowania strony. */
export function setAutoUpdateEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(PREF_KEY, enabled ? "1" : "0");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent("shadow:auto-update-changed", { detail: enabled }));
}

function currentAssets(): string {
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'))
    .map((s) => s.getAttribute("src") || "")
    .filter(Boolean);
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]'))
    .map((l) => l.getAttribute("href") || "")
    .filter((h) => h.includes("/assets/"));
  return [...scripts, ...links].map((x) => x.replace(/^https?:\/\/[^/]+/, "")).sort().join("|");
}

function remoteAssets(html: string): string {
  const found = new Set<string>();
  for (const m of html.matchAll(/\/assets\/index-[A-Za-z0-9_-]+\.(?:js|css)/g)) found.add(m[0]);
  return Array.from(found).sort().join("|");
}

async function clearCachesAndReload(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    /* ignore */
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    /* ignore */
  }
  window.location.reload();
}

export function startAutoUpdate(): void {
  if (typeof window === "undefined" || !import.meta.env.PROD) return;
  const local = currentAssets();
  if (!local) return;
  let busy = false;

  const check = async () => {
    if (busy || !isAutoUpdateEnabled()) return;
    busy = true;
    try {
      const res = await fetch(`/?_=${Date.now()}`, { cache: "no-store", headers: { Accept: "text/html" } });
      if (res.ok) {
        const html = await res.text();
        const remote = remoteAssets(html);
        if (remote && remote !== local) {
          toast.info("Nowa wersja SHADOW — aktualizuję stronę…");
          await new Promise((r) => window.setTimeout(r, 900));
          await clearCachesAndReload();
          return;
        }
      }
    } catch {
      /* brak sieci — spróbujemy później */
    } finally {
      busy = false;
    }
  };

  window.setInterval(() => void check(), 45000);
  window.addEventListener("focus", () => void check());
  window.addEventListener("shadow:auto-update-changed", () => void check());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void check();
  });
  // pierwsze sprawdzenie chwilę po starcie
  window.setTimeout(() => void check(), 8000);
}
