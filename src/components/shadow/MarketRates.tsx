import { useEffect, useState } from "react";
import { useShadow } from "@/lib/shadow-store";
import { EXCHANGES, userStorageKey, useUserPrefs, type ExchangeId } from "@/lib/user-prefs";
import { cn } from "@/lib/cn";

/**
 * Kursy krypto z publicznych API giełd. Użytkownik wybiera giełdę w Ustawieniach
 * (CoinGecko / Kraken / Binance). Gdy wybrana nie odpowiada, używana jest kolejna z listy.
 * Odświeżanie co 30 s. Brak kluczy — dane publiczne.
 */

export interface MarketRate {
  symbol: string;
  price: number;
  change: number | null;
}

const PAIRS = [
  { pair: "BTCUSDT", id: "bitcoin", sym: "BTC", kraken: "XXBTZUSD" },
  { pair: "ETHUSDT", id: "ethereum", sym: "ETH", kraken: "XETHZUSD" },
  { pair: "SOLUSDT", id: "solana", sym: "SOL", kraken: "SOLUSD" },
  { pair: "BNBUSDT", id: "binancecoin", sym: "BNB", kraken: "" },
  { pair: "XRPUSDT", id: "ripple", sym: "XRP", kraken: "XXRPZUSD" },
  { pair: "DOGEUSDT", id: "dogecoin", sym: "DOGE", kraken: "XDGUSD" },
  { pair: "ADAUSDT", id: "cardano", sym: "ADA", kraken: "ADAUSD" },
  { pair: "LTCUSDT", id: "litecoin", sym: "LTC", kraken: "XLTCZUSD" },
];

/* ------------------------------------------------------------- CoinGecko */
type GeckoRow = Record<string, { usd?: number; usd_24h_change?: number }>;

async function fetchCoinGecko(signal: AbortSignal): Promise<MarketRate[]> {
  const ids = PAIRS.map((p) => p.id).join(",");
  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`,
    { signal, headers: { Accept: "application/json" } },
  );
  if (!res.ok) throw new Error(`coingecko_${res.status}`);
  const data = (await res.json()) as GeckoRow;
  const out: MarketRate[] = [];
  for (const p of PAIRS) {
    const row = data?.[p.id];
    const price = Number(row?.usd);
    if (!Number.isFinite(price) || price <= 0) continue;
    const ch = Number(row?.usd_24h_change);
    out.push({ symbol: p.sym, price, change: Number.isFinite(ch) ? ch : null });
  }
  if (!out.length) throw new Error("coingecko_empty");
  return out;
}

/* ---------------------------------------------------------------- Binance */
interface BinanceRow {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
}

async function fetchBinance(signal: AbortSignal): Promise<MarketRate[]> {
  const q = encodeURIComponent(JSON.stringify(PAIRS.map((p) => p.pair)));
  const res = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${q}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`binance_${res.status}`);
  const arr = (await res.json()) as BinanceRow[];
  const out: MarketRate[] = [];
  for (const p of PAIRS) {
    const row = Array.isArray(arr) ? arr.find((a) => a.symbol === p.pair) : undefined;
    if (!row) continue;
    const price = Number(row.lastPrice);
    const change = Number(row.priceChangePercent);
    if (!Number.isFinite(price) || price <= 0) continue;
    out.push({ symbol: p.sym, price, change: Number.isFinite(change) ? change : null });
  }
  if (!out.length) throw new Error("binance_empty");
  return out;
}

/* ----------------------------------------------------------------- Kraken */
interface KrakenTicker {
  c?: [string, string];
  o?: string;
}

async function fetchKraken(signal: AbortSignal): Promise<MarketRate[]> {
  const pairs = PAIRS.map((p) => p.kraken).filter(Boolean).join(",");
  const res = await fetch(`https://api.kraken.com/0/public/Ticker?pair=${pairs}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`kraken_${res.status}`);
  const data = (await res.json()) as { error?: string[]; result?: Record<string, KrakenTicker> };
  if (data.error?.length || !data.result) throw new Error("kraken_error");
  const out: MarketRate[] = [];
  for (const p of PAIRS) {
    if (!p.kraken) continue;
    const row = data.result[p.kraken];
    if (!row) continue;
    const price = Number(row.c?.[0]);
    const open = Number(row.o);
    if (!Number.isFinite(price) || price <= 0) continue;
    const change = Number.isFinite(open) && open > 0 ? ((price - open) / open) * 100 : null;
    out.push({ symbol: p.sym, price, change });
  }
  if (!out.length) throw new Error("kraken_empty");
  return out;
}

const FETCHERS: Record<ExchangeId, { label: string; fn: (signal: AbortSignal) => Promise<MarketRate[]> }> = {
  coingecko: { label: "CoinGecko", fn: fetchCoinGecko },
  kraken: { label: "Kraken", fn: fetchKraken },
  binance: { label: "Binance", fn: fetchBinance },
};

export function useMarketRates(intervalMs = 30000) {
  const { user } = useShadow();
  const prefs = useUserPrefs(userStorageKey(user));
  const chosen = prefs.exchange;

  const [rows, setRows] = useState<MarketRate[]>([]);
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const order: ExchangeId[] = [chosen, ...(Object.keys(FETCHERS) as ExchangeId[]).filter((e) => e !== chosen)];
    const load = async () => {
      let ok = false;
      for (const id of order) {
        try {
          const r = await FETCHERS[id].fn(ctrl.signal);
          if (!active) return;
          setRows(r);
          setSource(FETCHERS[id].label);
          setError(null);
          ok = true;
          break;
        } catch {
          /* spróbuj następnej giełdy */
        }
      }
      if (!active) return;
      if (!ok) setError("Brak połączenia z giełdą (CoinGecko / Kraken / Binance).");
      setLoading(false);
    };
    setLoading(true);
    void load();
    const id = window.setInterval(() => void load(), intervalMs);
    return () => {
      active = false;
      ctrl.abort();
      window.clearInterval(id);
    };
  }, [intervalMs, chosen]);

  return { rows, source, loading, error, chosen };
}

/** Lista dostępnych giełd (etykiety). */
export const EXCHANGE_OPTIONS = EXCHANGES;

export function fmtRatePrice(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v >= 1000) return `$${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (v >= 1) return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${v.toLocaleString("en-US", { maximumFractionDigits: 6 })}`;
}

function ChangePill({ change }: { change: number | null }) {
  if (change === null) return <span className="text-[var(--muted)]">—</span>;
  const up = change >= 0;
  return (
    <span className={cn("font-semibold tabular-nums", up ? "text-[var(--green,#4ade80)]" : "text-[var(--red,#f87171)]")}>
      {up ? "+" : ""}
      {change.toFixed(2)}%
    </span>
  );
}

/** Kompaktowa lista kursów (hub, prawy panel). */
export function MarketRatesCompact({ limit = 5 }: { limit?: number }) {
  const { rows, source, loading, error } = useMarketRates();
  if (loading && rows.length === 0) {
    return <p className="text-[12.5px] text-[var(--muted)]">Pobieram kursy z giełdy…</p>;
  }
  if (error && rows.length === 0) {
    return <p className="text-[12.5px] text-[var(--muted)]">{error}</p>;
  }
  return (
    <div className="flex flex-col gap-1.5">
      {rows.slice(0, limit).map((r) => (
        <div
          key={r.symbol}
          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
        >
          <span className="font-display text-[11.5px] font-bold tracking-[0.06em] text-[var(--text)]">{r.symbol}</span>
          <span className="text-[12.5px] tabular-nums text-[var(--text-2)]">{fmtRatePrice(r.price)}</span>
          <span className="text-[11.5px] tabular-nums">
            <ChangePill change={r.change} />
          </span>
        </div>
      ))}
      <div className="mt-0.5 flex items-center justify-between text-[10.5px] text-[var(--muted)]">
        <span>Źródło: {source || "—"} · dane publiczne</span>
        <span>odświeżanie 30 s</span>
      </div>
    </div>
  );
}

/** Pełna tabela kursów (moduł SHADOW MINING, gdy /api/coins jest pusty). */
export function MarketRatesTable() {
  const { rows, source, loading, error } = useMarketRates();
  if (loading && rows.length === 0) {
    return <p className="text-[13px] text-[var(--muted)]">Pobieram kursy z giełdy…</p>;
  }
  if (error && rows.length === 0) {
    return <p className="text-[13px] text-[var(--muted)]">{error}</p>;
  }
  return (
    <>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Moneta</th>
              <th>Cena (USD)</th>
              <th>Zmiana 24h</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.symbol}>
                <td className="font-semibold text-[var(--text)]">
                  {r.symbol}
                  <span className="ml-2 text-xs text-[var(--muted)]">{r.symbol}/USDT</span>
                </td>
                <td className="tabular-nums">{fmtRatePrice(r.price)}</td>
                <td className="tabular-nums">
                  <ChangePill change={r.change} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-[var(--muted)]">
        Źródło: {source || "—"} · dane publiczne · odświeżanie co 30 s
      </p>
    </>
  );
}
