import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowUp,
  EyeOff,
  Languages,
  MessageSquare,
  RotateCcw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, type ChatResponse, type HistoryMessage } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import {
  PILLAR_CHAT_MODES,
  PILLAR_ORDER,
  PILLARS,
  findPersonaByIdOrName,
  type LanguageCode,
} from "@/lib/shadow-domain";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format";
import { Badge, Btn, LoginGate, Note, Panel, PersonaPill } from "@/components/shadow/shared";
import { ShadowOrb } from "@/components/shadow/visuals";

export interface ChatSearch {
  q?: string;
  mode?: string;
}

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  ts: number;
  meta?: {
    persona?: string | null;
    mode?: string | null;
    domain?: string | null;
    tools?: string[];
    incognito?: boolean;
    error?: boolean;
  };
}

/** Lista trybów czatu wyprowadzona z mapy filar → tryb backendu. */
const MODE_OPTIONS: { value: string; label: string }[] = (() => {
  const seen = new Map<string, string>();
  for (const id of PILLAR_ORDER) {
    const mode = PILLAR_CHAT_MODES[id];
    if (mode && !seen.has(mode)) seen.set(mode, PILLARS[id].name);
  }
  return Array.from(seen, ([value, label]) => ({ value, label }));
})();

function modeLabel(mode: string | null | undefined): string {
  if (!mode) return "AUTO";
  return MODE_OPTIONS.find((m) => m.value === mode)?.label ?? mode.toUpperCase();
}

function webSessionId(): string {
  const key = "shadow_web_session";
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing.length > 0 && existing.length <= 40) return existing;
    const next = `web_${Date.now().toString(36)}`;
    localStorage.setItem(key, next);
    return next;
  } catch {
    return "web";
  }
}

function normalizeHistory(messages: HistoryMessage[]): UiMessage[] {
  const out: UiMessage[] = [];
  messages.forEach((raw, idx) => {
    const roleRaw = String(raw.role ?? "").toLowerCase();
    const content = String(raw.content ?? raw.text ?? raw.message ?? "").trim();
    if (!content) return;
    if (roleRaw === "system" || roleRaw === "tool") return;
    const isUser = roleRaw === "user" || roleRaw === "human";
    const tsRaw = raw.ts ?? raw.created_at ?? Date.now();
    const ts = typeof tsRaw === "number" ? (tsRaw < 1e12 ? tsRaw * 1000 : tsRaw) : Date.parse(String(tsRaw)) || Date.now();
    out.push({
      id: `h-${idx}-${ts}`,
      role: isUser ? "user" : "assistant",
      content,
      ts,
    });
  });
  return out;
}

let uidCounter = 0;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now()}-${uidCounter}`;
}

function langCode(language: LanguageCode): string {
  return language === "pl" ? "pl" : language;
}

/** Języki docelowe dla „Tłumacz rozmowę”. Domyślny: pl. */
const CHAT_TRANSLATE_LANGS: readonly { code: string; label: string }[] = [
  { code: "pl", label: "Polski" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "it", label: "Italiano" },
  { code: "uk", label: "Українська" },
  { code: "ru", label: "Русский" },
];
const CHAT_TRANSLATE_DEFAULT_LANG = "pl";
const LS_TRANSLATE_ENABLED = "chat_translate_enabled";
const LS_TRANSLATE_LANG = "chat_translate_lang";

function lsGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* brak dostępu do localStorage — ustawienie zostaje tylko w tej sesji */
  }
}

/**
 * /api/translate zwraca surową odpowiedź (np. JSON błędu albo stronę HTML) w polu
 * `translation`, gdy nie ma tłumaczenia. Taki tekst nie może trafić do czatu.
 */
function isLikelyRawError(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith("{")) return true;
  if (t.startsWith("[")) {
    if (t.includes('"')) return true;
    try {
      JSON.parse(t);
      return true;
    } catch {
      /* to nie jest poprawny JSON */
    }
  }
  if (t.startsWith("<")) return true;
  const lower = t.toLowerCase();
  return [
    "error",
    "internal server error",
    "bad gateway",
    "service unavailable",
    "gateway timeout",
    "too many requests",
    "unauthorized",
    "forbidden",
    "not found",
    "method not allowed",
  ].some((prefix) => lower.startsWith(prefix));
}

export function ChatPage({ search }: { search: ChatSearch }) {
  const { isLoggedIn, incognito, setIncognito, language, user } = useShadow();
  const navigate = useNavigate();
  const initialMode = MODE_OPTIONS.some((m) => m.value === search.mode) ? search.mode! : "";

  const [mode, setMode] = useState<string>(initialMode);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [input, setInput] = useState(search.q ?? "");
  const [sending, setSending] = useState(false);
  const [thinkingSince, setThinkingSince] = useState<number | null>(null);

  // „Tłumacz rozmowę”: tłumaczenia żyją tylko w pamięci sesji (nigdy w wiadomości ani w historii).
  const [translateEnabled, setTranslateEnabled] = useState<boolean>(() => {
    const v = lsGet(LS_TRANSLATE_ENABLED);
    return v === "1" || v === "true";
  });
  const [translateLang, setTranslateLang] = useState<string>(() => {
    const v = lsGet(LS_TRANSLATE_LANG);
    return CHAT_TRANSLATE_LANGS.some((l) => l.code === v) ? (v as string) : CHAT_TRANSLATE_DEFAULT_LANG;
  });
  const [translations, setTranslations] = useState<Record<string, string>>({});
  // Każde wyłączenie / zmiana języka / nowa rozmowa unieważnia trwające tłumaczenia.
  const translateRunRef = useRef(0);
  const messagesRef = useRef<UiMessage[]>([]);
  messagesRef.current = messages;
  const translateCfgRef = useRef({ enabled: translateEnabled, lang: translateLang });
  translateCfgRef.current = { enabled: translateEnabled, lang: translateLang };
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Reaguj na zmianę parametrów w adresie (np. wejście z filaru / persony).
  useEffect(() => {
    if (typeof search.q === "string" && search.q.length) setInput(search.q);
    if (search.mode !== undefined) {
      const m = MODE_OPTIONS.some((o) => o.value === search.mode) ? search.mode : "";
      setMode(m);
    } else if (search.q !== undefined) {
      // wejście z kafelka „Start” — tryb AUTO
    }
  }, [search.q, search.mode]);

  const translateOne = useCallback(async (id: string, text: string, lang: string, run: number) => {
    const clean = text.trim();
    if (!clean) return;
    try {
      const res = await api.translate(clean, lang);
      if (translateRunRef.current !== run) return;
      const translated = typeof res?.translation === "string" ? res.translation.trim() : "";
      if (!translated || isLikelyRawError(translated)) return;
      setTranslations((prev) => ({ ...prev, [id]: translated }));
    } catch {
      /* tłumaczenie jest opcjonalne — przy błędzie po prostu go nie pokazujemy */
    }
  }, []);

  // Historia z backendu (kanał „apk” = ten sam, co w aplikacji mobilnej).
  const loadHistory = useCallback(async () => {
    if (!isLoggedIn) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await api.chatHistory();
      const list = normalizeHistory(Array.isArray(res.messages) ? res.messages : []);
      setMessages(list);
      const cfg = translateCfgRef.current;
      if (cfg.enabled) {
        const run = translateRunRef.current;
        for (const m of list) {
          if (m.meta?.error) continue;
          void translateOne(m.id, m.content, cfg.lang, run);
        }
      }
    } catch (err) {
      setHistoryError(errorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, [isLoggedIn, translateOne]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Autofocus + przewinięcie na dół po wejściu z poleceniem.
  useEffect(() => {
    if (search.q) {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(search.q.length, search.q.length);
    }
  }, [search.q]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  // Auto-wysokość textarea.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  // Sprzątanie przy odmontowaniu.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      translateRunRef.current += 1;
    },
    [],
  );

  const toggleTranslate = () => {
    const next = !translateEnabled;
    setTranslateEnabled(next);
    lsSet(LS_TRANSLATE_ENABLED, next ? "1" : "0");
  };

  const pickTranslateLang = (code: string) => {
    setTranslateLang(code);
    lsSet(LS_TRANSLATE_LANG, code);
  };

  // Włączenie, wyłączenie albo zmiana języka: wyczyść i przetłumacz to, co widać.
  useEffect(() => {
    translateRunRef.current += 1;
    const run = translateRunRef.current;
    setTranslations({});
    if (!translateEnabled) return;
    for (const m of messagesRef.current) {
      if (m.meta?.error) continue;
      void translateOne(m.id, m.content, translateLang, run);
    }
  }, [translateEnabled, translateLang, translateOne]);

  const empty = messages.length === 0;
  const lastAssistant = useMemo(
    () => [...messages].reverse().find((m) => m.role === "assistant" && !m.meta?.error),
    [messages],
  );

  const applyMode = (value: string) => {
    setMode(value);
    navigate({
      to: "/chat",
      search: (prev: ChatSearch) => ({ ...prev, mode: value || undefined }),
      replace: true,
    });
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    if (!isLoggedIn) {
      toast.info("Zaloguj się, aby rozmawiać z SHADOW.");
      navigate({ to: "/auth" });
      return;
    }
    if (sending) return;

    const userMsg: UiMessage = { id: nextId("u"), role: "user", content: text, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    if (translateCfgRef.current.enabled) {
      void translateOne(userMsg.id, text, translateCfgRef.current.lang, translateRunRef.current);
    }
    setInput("");
    setSending(true);
    setThinkingSince(Date.now());
    setHistoryError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res: ChatResponse = await api.chat(
        {
          text,
          mode: mode || undefined,
          lang: langCode(language),
          incognito: incognito || undefined,
          client: "web",
          session_id: webSessionId(),
        },
        controller.signal,
      );
      const replyText = res.reply || "(pusta odpowiedź)";
      const replyMsg: UiMessage = {
        id: nextId("s"),
        role: "assistant",
        content: replyText,
        ts: Date.now(),
        meta: {
          persona: res.persona ?? null,
          mode: res.mode ?? (mode || null),
          domain: res.domain ?? null,
          tools: Array.isArray(res.tools_used) ? res.tools_used : [],
          incognito: res.incognito,
        },
      };
      setMessages((prev) => [...prev, replyMsg]);
      if (translateCfgRef.current.enabled && res.reply) {
        void translateOne(replyMsg.id, replyText, translateCfgRef.current.lang, translateRunRef.current);
      }
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("e"),
          role: "assistant",
          content: aborted ? "Przerwano generowanie odpowiedzi." : errorMessage(err),
          ts: Date.now(),
          meta: { error: true, mode: mode || null },
        },
      ]);
      if (!aborted) toast.error(errorMessage(err));
    } finally {
      setSending(false);
      setThinkingSince(null);
      abortRef.current = null;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  const newConversation = () => {
    abortRef.current?.abort();
    translateRunRef.current += 1;
    setTranslations({});
    setMessages([]);
    setHistoryError(null);
    setInput("");
    navigate({ to: "/chat", search: { mode: mode || undefined, q: undefined }, replace: true });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* ------------------------------------------------------------- nagłówek */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="section-label mb-1">Czat · kanał APK / web · SHADOW core</div>
          <h1 className="flex items-center gap-2.5 font-display text-[26px] font-extrabold leading-tight tracking-wide text-[var(--text)] md:text-[30px]">
            <MessageSquare className="h-6 w-6 text-[var(--primary-3)]" aria-hidden="true" />
            Czat z SHADOW
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-2)]">
            Wybierz tryb filaru albo zostaw <strong className="text-[var(--text)]">AUTO</strong> — wtedy
            backend sam dobiera personę i narzędzia. Ta sama historia co w aplikacji mobilnej.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleTranslate}
            className={cn("btn btn-sm", translateEnabled ? "btn-soft" : "btn-ghost")}
            aria-pressed={translateEnabled}
            data-testid="chat-translate-switch"
            title="Tłumacz rozmowę: tłumaczenie wiadomości na wybrany język (tylko w pamięci sesji, wiadomości bez zmian)"
          >
            <Languages className="h-3.5 w-3.5" />
            tłumacz rozmowę {translateEnabled ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setIncognito(!incognito)}
            className={cn("btn btn-sm", incognito ? "btn-outline" : "btn-ghost")}
            aria-pressed={incognito}
            title="Tryb incognito: rozmowa nie zapisuje wpisów w pamięci trwałej"
          >
            {incognito ? <EyeOff className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
            incognito {incognito ? "ON" : "OFF"}
          </button>
          <Btn
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => void loadHistory()}
            disabled={!isLoggedIn || sending}
          >
            Odśwież historię
          </Btn>
        </div>
      </div>

      {incognito ? (
        <Note tone="amber" icon={<EyeOff className="h-4 w-4" />}>
          Tryb incognito jest włączony — nowe rozmowy nie zapisują wpisów do pamięci SHADOW.
          Ustawienie zapisuje się również w preferencjach konta (możesz je wyłączyć tutaj lub w Ustawieniach).
        </Note>
      ) : null}

      {translateEnabled ? (
        <div className="flex flex-wrap items-center gap-1.5" data-testid="chat-translate-langs">
          <span className="section-label mr-1">Język tłumaczenia:</span>
          {CHAT_TRANSLATE_LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => pickTranslateLang(l.code)}
              className={cn("btn btn-sm", translateLang === l.code ? "btn-soft" : "btn-ghost")}
              aria-pressed={translateLang === l.code}
              data-testid={`chat-translate-lang-${l.code}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      ) : null}

      {!isLoggedIn ? (
        <LoginGate
          title="Czat wymaga zalogowanego konta"
          text="POST /api/chat i historia rozmów są przypisane do Twojego konta (e-mail + hasło, weryfikacja kodem przy rejestracji). Zaloguj się lub utwórz konto, aby rozmawiać z SHADOW."
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
          {/* ---------------------------------------------------- KOLUMNA CZATU */}
          <Panel className="flex min-h-[62vh] flex-col overflow-hidden">
            {/* pasek trybów */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] px-3.5 py-3">
              <button
                type="button"
                onClick={() => applyMode("")}
                className={cn("btn btn-sm", mode === "" ? "btn-soft" : "btn-ghost")}
                aria-pressed={mode === ""}
              >
                <Sparkles className="h-3.5 w-3.5" />
                AUTO
              </button>
              {MODE_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => applyMode(m.value)}
                  className={cn("btn btn-sm", mode === m.value ? "btn-soft" : "btn-ghost")}
                  aria-pressed={mode === m.value}
                  title={`Tryb backendu: ${m.value}`}
                >
                  {m.label}
                </button>
              ))}
              <span className="ml-auto hidden text-[11.5px] text-[var(--muted)] sm:inline">
                tryb: <span className="font-semibold text-[var(--text-2)]">{modeLabel(mode || null)}</span>
              </span>
            </div>

            {/* lista wiadomości */}
            <div className="flex max-h-[58vh] min-h-[300px] flex-1 flex-col gap-3.5 overflow-y-auto px-3.5 py-4 sm:px-5">
              {historyLoading && empty ? (
                <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-[var(--muted)]">
                  <ShadowOrb size={96} />
                  Wczytuję historię rozmów…
                </div>
              ) : historyError && empty ? (
                <Note tone="red" icon={<X className="h-4 w-4" />}>
                  {historyError}
                </Note>
              ) : empty && !sending ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8 text-center">
                  <ShadowOrb size={120} />
                  <div>
                    <h2 className="font-display text-lg font-bold tracking-wide text-[var(--text)]">
                      Witaj{user?.name ? `, ${user.name.split(/\s+/)[0]}` : ""}. O czym pracujemy?
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[var(--muted)]">
                      Napisz polecenie albo wybierz podpowiedź. Możesz też poprosić o konkretny filar u góry.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      "Co słychać w newsach o AI?",
                      "Przygotuj krótki plan oszczędzania energii w koparkach",
                      "Sprawdź stan systemu i integracji",
                      "Pomóż napisać mail do kontrahenta",
                    ].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setInput(s);
                          inputRef.current?.focus();
                        }}
                        className="rounded-full border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-3.5 py-1.5 text-left text-[12.5px] text-[var(--text-2)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((m) =>
                    m.role === "user" ? (
                      <div key={m.id} className="fade-in flex w-full justify-end">
                        <div className="flex min-w-0 max-w-[92%] flex-col items-end gap-1">
                          <div className="chat-bubble user">{m.content}</div>
                          {translations[m.id] ? (
                            <div
                              className="whitespace-pre-wrap px-1 text-[12px] italic leading-relaxed text-[var(--muted)]"
                              data-testid="chat-msg-user-translation"
                            >
                              {translations[m.id]}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <div key={m.id} className="fade-in flex w-full items-start gap-2.5">
                        <span
                          className="mt-1 hidden h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)] sm:grid"
                          aria-hidden="true"
                        >
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <div className="flex min-w-0 max-w-[92%] flex-col gap-1.5">
                          <div className={cn("chat-bubble shadow", m.meta?.error && "error")}>{m.content}</div>
                          {translations[m.id] ? (
                            <div
                              className="whitespace-pre-wrap px-1 text-[12px] italic leading-relaxed text-[var(--muted)]"
                              data-testid="chat-msg-shadow-translation"
                            >
                              {translations[m.id]}
                            </div>
                          ) : null}
                          {m.meta && !m.meta.error ? (
                            <div className="flex flex-wrap items-center gap-1.5 pl-1">
                              {m.meta.persona ? (
                                <PersonaPill
                                  name={
                                    findPersonaByIdOrName(m.meta.persona)?.name ?? String(m.meta.persona)
                                  }
                                />
                              ) : null}
                              {m.meta.mode ? <Badge tone="primary">tryb: {modeLabel(m.meta.mode)}</Badge> : null}
                              {m.meta.domain ? <Badge tone="blue">domena: {m.meta.domain}</Badge> : null}
                              {m.meta.incognito ? (
                                <Badge tone="amber">
                                  <EyeOff className="mr-1 inline h-3 w-3" />
                                  incognito
                                </Badge>
                              ) : null}
                              {m.meta.tools && m.meta.tools.length > 0 ? (
                                <Badge tone="green">
                                  <Wrench className="mr-1 inline h-3 w-3" />
                                  {m.meta.tools.join(", ")}
                                </Badge>
                              ) : null}
                              <span className="text-[10.5px] text-[var(--muted)]">{formatClock(new Date(m.ts))}</span>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ),
                  )}

                  {sending ? (
                    <div className="fade-in flex w-full items-start gap-2.5" aria-live="polite">
                      <span
                        className="mt-1 hidden h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)] sm:grid"
                        aria-hidden="true"
                      >
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div className="chat-bubble shadow flex items-center gap-2.5">
                        <span className="typing-dots" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                        <span className="text-[13px] text-[var(--muted)]">
                          SHADOW analizuje{thinkingSince ? "…" : ""}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
              <div ref={bottomRef} />
            </div>

            {/* composer */}
            <form
              className="border-t border-[var(--border)] bg-[rgba(6,5,14,.45)] p-3 sm:p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <div className="flex items-end gap-2 rounded-2xl border border-[var(--border)] bg-[rgba(6,5,14,.65)] p-2 pl-3.5 transition focus-within:border-[var(--border-strong)] focus-within:shadow-[0_0_0_3px_var(--glow-soft)]">
                <textarea
                  ref={(el) => {
                    textareaRef.current = el;
                    inputRef.current = el;
                  }}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  rows={1}
                  maxLength={1500}
                  placeholder="Napisz do SHADOW… (Enter wysyła, Shift+Enter nowa linia)"
                  className="max-h-[180px] min-h-[40px] w-full min-w-0 resize-none bg-transparent py-2 text-sm leading-relaxed text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                  aria-label="Wiadomość do SHADOW"
                  disabled={!isLoggedIn}
                />
                {sending ? (
                  <Btn
                    type="button"
                    variant="danger-soft"
                    size="sm"
                    icon={<Square className="h-3.5 w-3.5" />}
                    onClick={stop}
                    aria-label="Zatrzymaj generowanie"
                  >
                    Stop
                  </Btn>
                ) : (
                  <Btn
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!input.trim() || !isLoggedIn}
                    icon={<Send className="h-3.5 w-3.5" />}
                    aria-label="Wyślij wiadomość"
                  >
                    Wyślij
                  </Btn>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[var(--muted)]">
                <span>
                  {input.length}/1500 · tryb <strong className="text-[var(--text-2)]">{modeLabel(mode || null)}</strong>
                  {mode ? ` · ${PILLAR_ORDER.filter((p) => PILLAR_CHAT_MODES[p] === mode).map((p) => PILLARS[p].name).join(" / ")}` : ""}
                </span>
                <button
                  type="button"
                  onClick={newConversation}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition hover:text-[var(--text)]"
                  title="Wyczyść widok czatu (historia w backendzie zostaje)"
                >
                  <Trash2 className="h-3 w-3" />
                  Nowa rozmowa (czyść widok)
                </button>
              </div>
            </form>
          </Panel>

          {/* ------------------------------------------------------ PANEL BOCZNY */}
          <div className="flex flex-col gap-3">
            <Panel className="panel-pad">
              <div className="section-label mb-2">Ostatnia odpowiedź</div>
              {lastAssistant ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {lastAssistant.meta?.persona ? (
                      <PersonaPill
                        name={findPersonaByIdOrName(lastAssistant.meta.persona)?.name ?? String(lastAssistant.meta.persona)}
                      />
                    ) : (
                      <Badge tone="primary">SHADOW</Badge>
                    )}
                    {lastAssistant.meta?.mode ? (
                      <Badge tone="blue">{modeLabel(lastAssistant.meta.mode)}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-2.5 line-clamp-6 text-[12.5px] leading-relaxed text-[var(--text-2)]">
                    {lastAssistant.content}
                  </p>
                  {lastAssistant.meta?.tools && lastAssistant.meta.tools.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {lastAssistant.meta.tools.map((t) => (
                        <span key={t} className="code-chip">
                          {t}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">
                  Po pierwszej odpowiedzi zobaczysz tutaj personę, tryb filaru, domenę i użyte narzędzia.
                </p>
              )}
            </Panel>

            <Panel className="panel-pad">
              <div className="section-label mb-2">Skróty</div>
              <div className="flex flex-col gap-1.5 text-[12.5px]">
                <Link to="/agents" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--text-2)] transition hover:bg-white/5 hover:text-[var(--text)]">
                  <UserRound className="h-4 w-4 text-[var(--primary-3)]" />
                  25 person — wybierz personę
                </Link>
                <Link to="/pillars" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--text-2)] transition hover:bg-white/5 hover:text-[var(--text)]">
                  <Sparkles className="h-4 w-4 text-[var(--primary-3)]" />
                  9 filarów i ich tryby
                </Link>
                <Link to="/memory" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[var(--text-2)] transition hover:bg-white/5 hover:text-[var(--text)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--primary-3)]" />
                  Pamięć długotrwała
                </Link>
              </div>
            </Panel>

            <Panel className="panel-soft p-4">
              <div className="flex items-start gap-2.5">
                <ArrowUp className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-3)]" aria-hidden="true" />
                <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                  Operacje zmieniające stan (wysyłka, płatność, zmiana w systemie) trafiają do
                  <Link to="/missions" className="mx-1 font-semibold text-[var(--primary-3)] hover:underline">
                    Misji i zgód
                  </Link>
                  i czekają na Twoje zatwierdzenie — SHADOW nie wykona ich sam.
                </p>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
