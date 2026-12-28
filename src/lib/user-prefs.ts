import { useSyncExternalStore } from "react";

/**
 * Preferencje użytkownika (per konto SHADOW), zapisane w tej przeglądarce:
 * - skrzynki e-mail (wiele, jedna aktywna),
 * - portfele / adresy krypto do podglądu,
 * - wybrana giełda do podglądu kursów.
 * Klucz: konto użytkownika (user_id lub e-mail), żeby każdy miał swoje ustawienia.
 */

export type ExchangeId = "coingecko" | "kraken" | "binance";

export const EXCHANGES: { id: ExchangeId; label: string; note: string }[] = [
  { id: "coingecko", label: "CoinGecko", note: "kursy rynkowe, publiczne API, bez klucza" },
  { id: "kraken", label: "Kraken", note: "giełda, ticker 24h (bez BNB)" },
  { id: "binance", label: "Binance", note: "giełda, ticker 24h (w niektórych krajach zablokowana)" },
];

export const COINS = ["BTC", "ETH", "SOL", "USDT", "BNB", "XRP", "DOGE", "ADA", "LTC", "INNE"] as const;

export type MessengerId =
  | "whatsapp"
  | "telegram"
  | "facebook"
  | "instagram"
  | "x"
  | "tiktok"
  | "youtube"
  | "linkedin"
  | "discord"
  | "signal";

export const MESSENGERS: { id: MessengerId; label: string; placeholder: string; hint: string }[] = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    placeholder: "numer z kierunkowym, np. +48 600 123 456",
    hint: "Otwiera czat wa.me",
  },
  {
    id: "telegram",
    label: "Telegram",
    placeholder: "nick bez @ lub link t.me/…",
    hint: "Otwiera czat t.me",
  },
  {
    id: "facebook",
    label: "Facebook",
    placeholder: "link do profilu/strony (facebook.com/…) lub nazwa strony",
    hint: "Otwiera profil lub stronę",
  },
  {
    id: "instagram",
    label: "Instagram",
    placeholder: "nick bez @ lub link instagram.com/…",
    hint: "Otwiera profil na Instagramie",
  },
  {
    id: "x",
    label: "X (Twitter)",
    placeholder: "nick bez @ lub link x.com/…",
    hint: "Otwiera profil na X",
  },
  {
    id: "tiktok",
    label: "TikTok",
    placeholder: "nick bez @ lub link tiktok.com/@…",
    hint: "Otwiera profil na TikToku",
  },
  {
    id: "youtube",
    label: "YouTube",
    placeholder: "nazwa kanału, @handle lub link youtube.com/…",
    hint: "Otwiera kanał na YouTube",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    placeholder: "link do profilu (linkedin.com/in/…) lub nazwa profilu",
    hint: "Otwiera profil na LinkedIn",
  },
  {
    id: "discord",
    label: "Discord",
    placeholder: "link zaproszenia (discord.gg/…) lub ID użytkownika",
    hint: "Otwiera serwer lub profil Discord",
  },
  {
    id: "signal",
    label: "Signal",
    placeholder: "numer z kierunkowym, np. +48 600 123 456 lub link signal.me/…",
    hint: "Otwiera czat w Signal",
  },
];

export interface MessengerLink {
  id: string;
  kind: MessengerId;
  value: string;
  label: string;
}

/** Adres do otwarcia kontaktu w danym komunikatorze. */
export function messengerUrl(kind: MessengerId, value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const isUrl = /^https?:\/\//i.test(v);
  // linki bez schematu, np. "www.x.com/foo" → dopisz https://
  const asUrl = isUrl ? v : /^(?:www\.)?[a-z0-9-]+\.[a-z]{2,}\//i.test(v) ? `https://${v}` : null;
  const nick = (prefixes: RegExp) => v.replace(/^@+/, "").replace(prefixes, "").replace(/\/+$/, "").trim();

  switch (kind) {
    case "whatsapp": {
      if (asUrl) return asUrl;
      const digits = v.replace(/\D/g, "");
      return digits.length >= 8 ? `https://wa.me/${digits}` : null;
    }
    case "signal": {
      if (asUrl) return asUrl;
      const digits = v.replace(/[^\d+]/g, "");
      return digits.replace(/\D/g, "").length >= 8 ? `https://signal.me/#p/${digits}` : null;
    }
    case "telegram": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:t\.me|telegram\.me)\//i);
      return n ? `https://t.me/${encodeURIComponent(n)}` : null;
    }
    case "facebook": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:www\.)?(?:facebook|fb)\.com\//i);
      return n ? `https://facebook.com/${encodeURIComponent(n)}` : null;
    }
    case "instagram": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:www\.)?(?:instagram|insta)\.com\//i);
      return n ? `https://instagram.com/${encodeURIComponent(n)}` : null;
    }
    case "x": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:www\.)?(?:x|twitter)\.com\//i);
      return n ? `https://x.com/${encodeURIComponent(n)}` : null;
    }
    case "tiktok": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:www\.)?tiktok\.com\//i);
      return n ? `https://www.tiktok.com/@${encodeURIComponent(n)}` : null;
    }
    case "youtube": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:www\.)?youtube\.com\//i);
      if (!n) return null;
      return n.startsWith("@") ? `https://www.youtube.com/${encodeURIComponent(n)}` : `https://www.youtube.com/@${encodeURIComponent(n)}`;
    }
    case "linkedin": {
      if (asUrl) return asUrl;
      const n = nick(/^(?:www\.)?linkedin\.com\//i);
      if (!n) return null;
      if (/^(in|company|school)\//i.test(n)) return `https://www.linkedin.com/${n}`;
      return `https://www.linkedin.com/in/${encodeURIComponent(n)}`;
    }
    case "discord": {
      if (asUrl) return asUrl;
      if (/^\d{15,25}$/.test(v)) return `https://discord.com/users/${v}`;
      const n = nick(/^(?:www\.)?(?:discord\.gg|discord\.com\/invite)\//i);
      return n ? `https://discord.gg/${encodeURIComponent(n)}` : null;
    }
    default:
      return asUrl;
  }
}

export interface Mailbox {
  id: string;
  address: string;
  label: string;
}

export interface SavedWallet {
  id: string;
  coin: string;
  address: string;
  label: string;
}

export interface UserPrefs {
  mailboxes: Mailbox[];
  activeMailboxId: string | null;
  wallets: SavedWallet[];
  messengers: MessengerLink[];
  exchange: ExchangeId;
}

const DEFAULT_PREFS: UserPrefs = {
  mailboxes: [],
  activeMailboxId: null,
  wallets: [],
  messengers: [],
  exchange: "coingecko",
};

const listeners = new Set<() => void>();
let cacheKey = "";
let cache: UserPrefs = DEFAULT_PREFS;

export function prefsKey(userKey: string): string {
  return `shadow_user_prefs_v1:${userKey || "guest"}`;
}

function normalize(raw: unknown): UserPrefs {
  const o = (raw ?? {}) as Partial<UserPrefs>;
  const mailboxes = Array.isArray(o.mailboxes)
    ? o.mailboxes
        .filter((m): m is Mailbox => Boolean(m && typeof m.address === "string"))
        .map((m) => ({
          id: String(m.id || newId()),
          address: String(m.address).trim(),
          label: String(m.label || "").trim(),
        }))
    : [];
  const wallets = Array.isArray(o.wallets)
    ? o.wallets
        .filter((w): w is SavedWallet => Boolean(w && typeof w.address === "string"))
        .map((w) => ({
          id: String(w.id || newId()),
          coin: String(w.coin || "BTC").toUpperCase(),
          address: String(w.address).trim(),
          label: String(w.label || "").trim(),
        }))
    : [];
  const messengers = Array.isArray(o.messengers)
    ? o.messengers
        .filter((m): m is MessengerLink => Boolean(m && typeof m.value === "string"))
        .map((m) => ({
          id: String(m.id || newId()),
          kind: (MESSENGERS.some((x) => x.id === m.kind) ? m.kind : "telegram") as MessengerId,
          value: String(m.value).trim(),
          label: String(m.label || "").trim(),
        }))
    : [];
  const exchange: ExchangeId = EXCHANGES.some((e) => e.id === o.exchange)
    ? (o.exchange as ExchangeId)
    : "coingecko";
  const activeMailboxId =
    o.activeMailboxId && mailboxes.some((m) => m.id === o.activeMailboxId)
      ? o.activeMailboxId
      : mailboxes[0]?.id ?? null;
  return { mailboxes, activeMailboxId, wallets, messengers, exchange };
}

function read(userKey: string): UserPrefs {
  try {
    const raw = localStorage.getItem(prefsKey(userKey));
    return raw ? normalize(JSON.parse(raw)) : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function getUserPrefs(userKey: string): UserPrefs {
  if (userKey !== cacheKey) {
    cacheKey = userKey;
    cache = read(userKey);
  }
  return cache;
}

export function updateUserPrefs(userKey: string, updater: (prev: UserPrefs) => UserPrefs): UserPrefs {
  const prev = getUserPrefs(userKey);
  const next = normalize(updater(prev));
  cacheKey = userKey;
  cache = next;
  try {
    localStorage.setItem(prefsKey(userKey), JSON.stringify(next));
  } catch {
    /* ignore */
  }
  emit();
  return next;
}

export function useUserPrefs(userKey: string): UserPrefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => getUserPrefs(userKey),
    () => DEFAULT_PREFS,
  );
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function userStorageKey(user: { user_id?: number; email?: string } | null): string {
  if (!user) return "guest";
  if (user.user_id) return `u${user.user_id}`;
  return user.email ? `e:${user.email.toLowerCase()}` : "guest";
}

/** Adres podglądu portfela w eksploratorze bloków. */
export function explorerUrl(coin: string, address: string): string | null {
  const c = coin.toUpperCase();
  const a = encodeURIComponent(address.trim());
  if (!a) return null;
  switch (c) {
    case "BTC":
      return `https://blockstream.info/address/${a}`;
    case "ETH":
      return `https://etherscan.io/address/${a}`;
    case "BNB":
      return `https://bscscan.com/address/${a}`;
    case "SOL":
      return `https://solscan.io/account/${a}`;
    case "XRP":
      return `https://xrpscan.com/account/${a}`;
    case "DOGE":
      return `https://dogechain.info/address/${a}`;
    case "ADA":
      return `https://cardanoscan.io/address/${a}`;
    case "LTC":
      return `https://litecoinspace.org/address/${a}`;
    default:
      return null;
  }
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
