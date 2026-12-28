function toDate(value: number | string | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return null;
    return new Date(value < 1e12 ? value * 1000 : value);
  }
  const asNumber = Number(value);
  if (Number.isFinite(asNumber) && /^\d+(\.\d+)?$/.test(value.trim())) {
    return new Date(asNumber < 1e12 ? asNumber * 1000 : asNumber);
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value: number | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(value: number | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatRelative(value: number | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return "—";
  const diffSec = Math.round((Date.now() - d.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 45) return "przed chwilą";
  const suffix = diffSec >= 0 ? "temu" : "od teraz";
  if (abs < 3600) return `${Math.round(abs / 60)} min ${suffix}`;
  if (abs < 86400) return `${Math.round(abs / 3600)} godz. ${suffix}`;
  if (abs < 86400 * 7) return `${Math.round(abs / 86400)} dni ${suffix}`;
  return formatDate(d.getTime());
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
}

export function formatLongDate(date: Date): string {
  const s = date.toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function humanizeAction(s?: string): string {
  return (s || "Operacja").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

const RISK_LABELS: Record<string, string> = {
  wysoki: "wysokie",
  sredni: "średnie",
  niski: "niskie",
  high: "wysokie",
  medium: "średnie",
  low: "niskie",
};

export function riskLabel(s?: string): string {
  if (!s) return "";
  return RISK_LABELS[s.toLowerCase()] ?? s;
}
