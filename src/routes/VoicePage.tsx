import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Shield,
  Speaker,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { cn } from "@/lib/cn";
import { Badge, Btn, LoginGate, Note, PageHead, Panel, PersonaPill } from "@/components/shadow/shared";
import type { AvatarVisualState } from "@/components/shadow/ShadowAvatarCanvas";
import { VoiceTransformFx } from "@/components/shadow/VoiceTransformFx";
import { useClapDetector } from "@/lib/use-clap";
import { findPersonaByIdOrName } from "@/lib/shadow-domain";

/* --------------------------------------------------- typy Web Speech API */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SPEECH_LANG: Record<string, string> = {
  pl: "pl-PL",
  en: "en-US",
  de: "de-DE",
  nl: "nl-NL",
  ru: "ru-RU",
};

export function VoicePage() {
  const { isLoggedIn, language, incognito } = useShadow();
  const [state, setState] = useState<AvatarVisualState>("idle");
  const [supported, setSupported] = useState<boolean>(true);
  const [ttsSupported, setTtsSupported] = useState<boolean>(true);
  const [speakReplies, setSpeakReplies] = useState<boolean>(true);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const [persona, setPersona] = useState<string | null>(null);
  const [mode, setMode] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [clapEnabled, setClapEnabled] = useState(true);
  const [awake, setAwake] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [recEnabled, setRecEnabled] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionText, setSessionText] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTextRef = useRef("");
  const manuallyStoppedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const speakRepliesRef = useRef(speakReplies);
  speakRepliesRef.current = speakReplies;

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognition()));
    setTtsSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      abortRef.current?.abort();
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!speakRepliesRef.current || !ttsSupported) return;
      const clean = text.replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim().slice(0, 900);
      if (!clean) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = SPEECH_LANG[language] ?? "pl-PL";
        utter.rate = 1.02;
        utter.onstart = () => setState("speaking");
        utter.onend = () => setState((s) => (s === "speaking" ? "idle" : s));
        utter.onerror = () => setState((s) => (s === "speaking" ? "idle" : s));
        window.speechSynthesis.speak(utter);
      } catch {
        /* synteza mowy niedostępna */
      }
    },
    [language, ttsSupported],
  );

  const playB64Audio = useCallback((b64?: string, mime?: string) => {
    if (!b64) return;
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime || "audio/wav" });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.onerror = () => URL.revokeObjectURL(url);
      void audio.play().catch(() => {});
    } catch { /* ignore */ }
  }, []);

  const refreshVoiceStatus = useCallback(async () => {
    try {
      const s = await api.voiceStatus();
      setSessionActive(Boolean(s.active));
      setRecEnabled(Boolean(s.rec_enabled));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (isLoggedIn) void refreshVoiceStatus();
  }, [isLoggedIn, refreshVoiceStatus]);

  const startSession = useCallback(async () => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      const r = await api.voiceSessionStart();
      setSessionActive(Boolean(r.session_active));
      setRecEnabled(Boolean(r.recording));
      if (r.text) setSessionText(r.text);
      playB64Audio(r.audio, r.mime);
      toast.success("Sesja głosowa rozpoczęta");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSessionBusy(false);
    }
  }, [sessionBusy, playB64Audio]);

  const stopSession = useCallback(async () => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      const r = await api.voiceSessionStop();
      setSessionActive(false);
      if (r.text) setSessionText(r.text);
      playB64Audio(r.audio, r.mime);
      toast.success("Sesja głosowa zakończona");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSessionBusy(false);
    }
  }, [sessionBusy, playB64Audio]);

  const toggleRec = useCallback(async (enabled: boolean) => {
    try {
      const r = await api.voiceRecToggle(enabled);
      setRecEnabled(Boolean(r.enabled));
      toast.success(enabled ? "Nagrywanie ON" : "Nagrywanie OFF");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }, []);
  const ask = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      if (!isLoggedIn) {
        toast.info("Zaloguj się, aby rozmawiać głosowo z SHADOW.");
        return;
      }
      setError(null);
      setQuestion(clean);
      setReply("");
      setPersona(null);
      setMode(null);
      setState("thinking");
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await api.chat(
          {
            text: clean,
            lang: language,
            incognito: incognito || undefined,
            client: "web",
            session_id: (() => {
              try {
                const key = "shadow_web_session";
                const existing = localStorage.getItem(key);
                if (existing && existing.length <= 40) return existing;
                const next = `web_${Date.now().toString(36)}`;
                localStorage.setItem(key, next);
                return next;
              } catch {
                return "web";
              }
            })(),
          },
          controller.signal,
        );
        setReply(res.reply || "(pusta odpowiedź)");
        setPersona(res.persona ?? null);
        setMode(res.mode ?? null);
        if (res.reply) speak(res.reply);
        else setState("idle");
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === "AbortError";
        setState("idle");
        if (!aborted) {
          setError(errorMessage(err));
          toast.error(errorMessage(err));
        }
      } finally {
        abortRef.current = null;
      }
    },
    [incognito, isLoggedIn, language, speak],
  );

  const startListening = useCallback(() => {
    if (!isLoggedIn) {
      toast.info("Zaloguj się, aby używać mikrofonu.");
      return;
    }
    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    setError(null);
    setReply("");
    setQuestion("");
    setTranscript("");
    setInterim("");
    finalTextRef.current = "";
    manuallyStoppedRef.current = false;

    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }

    const rec = new Ctor();
    rec.lang = SPEECH_LANG[language] ?? "pl-PL";
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setState("listening");
    };
    rec.onresult = (event) => {
      let interimText = "";
      let finalText = finalTextRef.current;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result?.[0]?.transcript ?? "";
        if (result.isFinal) finalText += `${piece} `;
        else interimText += piece;
      }
      finalTextRef.current = finalText;
      setTranscript(finalText.trim());
      setInterim(interimText.trim());
    };
    rec.onerror = (event) => {
      const code = event.error || "unknown";
      const map: Record<string, string> = {
        "not-allowed": "Brak zgody na mikrofon w przeglądarce. Zezwól na dostęp lub wpisz polecenie tekstem.",
        "service-not-allowed": "Rozpoznawanie mowy jest zablokowane w tej przeglądarce.",
        "no-speech": "Nie usłyszałem nic — spróbuj ponownie.",
        network: "Rozpoznawanie mowy wymaga połączenia z internetem.",
        aborted: "",
      };
      const msg = map[code] ?? `Błąd mikrofonu (${code}).`;
      if (msg) setError(msg);
    };
    rec.onend = () => {
      recognitionRef.current = null;
      setInterim("");
      const said = finalTextRef.current.trim();
      if (said) {
        void ask(said);
      } else {
        setState((s) => (s === "listening" ? "idle" : s));
        if (!manuallyStoppedRef.current && !finalTextRef.current) {
          // brak mowy — cichy powrót do gotowości
        }
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
      setState("idle");
      setError("Nie udało się uruchomić mikrofonu. Spróbuj ponownie.");
    }
  }, [ask, isLoggedIn, language]);

  const stopListening = () => {
    manuallyStoppedRef.current = true;
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setState((s) => (s === "listening" ? "idle" : s));
  };

  const toggleMic = () => {
    if (state === "listening") stopListening();
    else if (state === "speaking") {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
      setState("idle");
    } else if (state !== "thinking") {
      startListening();
    }
  };

  const stopAll = () => {
    abortRef.current?.abort();
    manuallyStoppedRef.current = true;
    try {
      recognitionRef.current?.abort();
    } catch {
      /* ignore */
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    setState("idle");
  };

  /** 1 klaśnięcie — wybudzenie SHADOW do rozmowy (bez nasłuchu). */
  const onClapSingle = useCallback(() => {
    if (sessionActive || sessionBusy) return;
    void startSession();
  }, [sessionActive, sessionBusy, startSession]);

  /** 2 klaśnięcia — przejście w nasłuchiwanie. */
  const onClapDouble = useCallback(() => {
    if (!sessionActive || sessionBusy) return;
    void stopSession();
  }, [sessionActive, sessionBusy, stopSession]);

  const clapStatus = useClapDetector({
    enabled: clapEnabled && isLoggedIn,
    onSingle: onClapSingle,
    onDouble: onClapDouble,
  });

  const submitText = (e: React.FormEvent) => {
    e.preventDefault();
    const text = textInput.trim();
    if (!text) return;
    setTextInput("");
    void ask(text);
  };

  return (
    <div>
      <PageHead
        eyebrow="Moduł · GŁOS · Web Speech API"
        title="Głos SHADOW"
        subtitle="Rozmawiaj z SHADOW głosem lub tekstem. Awatar reaguje na stan: gotowość, nasłuch, myślenie i mowę. Rozpoznawanie mowy działa w przeglądarce (Chrome / Edge) i wymaga zgody na mikrofon."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              className={cn("btn btn-sm", speakReplies ? "btn-soft" : "btn-ghost")}
              aria-pressed={speakReplies}
              title="Czytaj odpowiedzi SHADOW na głos (synteza mowy przeglądarki)"
            >
              {speakReplies ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              czytaj odpowiedzi {speakReplies ? "ON" : "OFF"}
            </button>
            <Badge tone={state === "listening" ? "amber" : state === "thinking" ? "primary" : state === "speaking" ? "blue" : "muted"}>
              {state === "idle" ? "gotowość" : state === "listening" ? "nasłuch" : state === "thinking" ? "myślenie" : "mowa"}
            </Badge>
          </div>
        }
      />

      {!isLoggedIn ? (
        <LoginGate
          title="Głos wymaga zalogowanego konta"
          text="Rozmowa głosowa korzysta z /api/chat przypisanego do Twojego konta SHADOW. Zaloguj się lub utwórz konto, aby mówić do SHADOW."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          {/* ------------------------------------------------------------- AWATAR */}
          <div className="flex flex-col gap-3">
            <div className="mx-auto w-full max-w-[420px]">
              <VoiceTransformFx
                active={state !== "idle"}
                state={state}
                onToggle={toggleMic}
                label="Awatar SHADOW — kliknij, aby rozmawiać"
              />
            </div>

            <Panel className="panel-soft p-3.5">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
                  <Mic className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="section-label">Sesja glosowa</div>
                  <div className="text-[12.5px] text-[var(--muted)]">
                    {sessionActive ? "Sesja aktywna" : "Sesja nieaktywna"}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Btn
                  variant={sessionActive ? "danger-soft" : "primary"}
                  size="sm"
                  icon={sessionActive ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  onClick={sessionActive ? stopSession : startSession}
                  disabled={sessionBusy}
                >
                  {sessionBusy ? "..." : sessionActive ? "Zakoncz sesje" : "Rozpocznij sesje"}
                </Btn>
                <button
                  type="button"
                  onClick={() => toggleRec(!recEnabled)}
                  className={cn("btn btn-sm", recEnabled ? "btn-soft" : "btn-ghost")}
                  aria-pressed={recEnabled}
                  title="Nagrywanie na PC (screen + kamera + audio)"
                >
                  <Square className="h-3.5 w-3.5" />
                  nagrywanie {recEnabled ? "ON" : "OFF"}
                </button>
              </div>
              {sessionText ? (
                <p className="mt-2 text-[12.5px] italic text-[var(--muted)]">{sessionText}</p>
              ) : null}
            </Panel>

            <Panel className="panel-soft p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setClapEnabled((v) => !v)}
                  className={cn("btn btn-sm", clapEnabled ? "btn-soft" : "btn-ghost")}
                  aria-pressed={clapEnabled}
                  data-testid="clap-toggle"
                  title="Wybudzanie SHADOW klaśnięciami (korzysta z mikrofonu)"
                >
                  <Hand className="h-3.5 w-3.5" />
                  klaśnięcia {clapEnabled ? "ON" : "OFF"}
                </button>
                <Badge
                  data-testid="clap-state"
                  tone={
                    state === "listening"
                      ? "amber"
                      : state === "thinking" || state === "speaking"
                        ? "primary"
                        : awake
                          ? "primary"
                          : "muted"
                  }
                >
                  {state === "listening"
                    ? "nasłuch"
                    : state === "thinking"
                      ? "myślenie"
                      : state === "speaking"
                        ? "mowa"
                        : awake
                          ? "obudzony — czekam na 2 klaśnięcia"
                          : "uśpiony"}
                </Badge>
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-[var(--muted)]">
                <strong className="text-[var(--text-2)]">1 klaśnięcie</strong> — wybudza SHADOW do rozmowy.{" "}
                <strong className="text-[var(--text-2)]">2 klaśnięcia</strong> — przechodzą w nasłuchiwanie.
                Po odpowiedzi SHADOW milknie i nie odzywa się bez ponownego klaśnięcia.
              </p>
              {clapStatus === "denied" ? (
                <Note tone="amber" className="mt-2">
                  Brak zgody na mikrofon — klaśnięcia nie działają. Zezwól na mikrofon w przeglądarce
                  albo użyj przycisku „Mów do SHADOW”.
                </Note>
              ) : null}
              {clapStatus === "unsupported" ? (
                <Note tone="amber" className="mt-2">
                  Ta przeglądarka nie obsługuje mikrofonu przez Web Audio — klaśnięcia nie działają.
                </Note>
              ) : null}
            </Panel>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {state === "thinking" || state === "speaking" ? (
                <Btn variant="danger-soft" icon={<Square className="h-4 w-4" />} onClick={stopAll}>
                  Zatrzymaj
                </Btn>
              ) : null}
              <Btn
                variant={state === "listening" ? "outline" : "primary"}
                size="lg"
                icon={state === "listening" ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                onClick={toggleMic}
                disabled={state === "thinking" || (!supported && state !== "listening")}
              >
                {state === "listening" ? "Zakończ nasłuch" : state === "speaking" ? "Przerwij mowę" : "Mów do SHADOW"}
              </Btn>
              {state === "speaking" ? (
                <Btn
                  variant="ghost"
                  icon={<Volume2 className="h-4 w-4" />}
                  onClick={() => void (reply && speak(reply))}
                >
                  Przeczytaj ponownie
                </Btn>
              ) : null}
            </div>

            {!supported ? (
              <Note tone="amber" icon={<AlertTriangle className="h-4 w-4" />}>
                Ta przeglądarka nie udostępnia Web Speech API (rozpoznawania mowy). Użyj Chrome lub Edge,
                albo wpisz polecenie tekstem w polu obok — SHADOW odpowie tak samo, a awatar ożyje przy
                odpowiedzi.
              </Note>
            ) : (
              <p className="text-center text-[11.5px] text-[var(--muted)]">
                Mowa jest przetwarzana przez usługę rozpoznawania przeglądarki (online). Kliknij kulę lub
                przycisk, aby rozpocząć nasłuch; po wypowiedzeniu zdania SHADOW odpowie.
              </p>
            )}

            {(transcript || interim) && state === "listening" ? (
              <Panel className="panel-soft p-4 text-center">
                <div className="section-label mb-1">Słyszę…</div>
                <p className="text-[15px] text-[var(--text)]">
                  {transcript} <span className="text-[var(--muted)]">{interim}</span>
                </p>
              </Panel>
            ) : null}
          </div>

          {/* ---------------------------------------------------- TRANSKRYPCJA / TEKST */}
          <div className="flex flex-col gap-3">
            {error ? (
              <Note tone="red" icon={<AlertTriangle className="h-4 w-4" />}>
                {error}
              </Note>
            ) : null}

            <Panel className="panel-pad" glow={Boolean(question)}>
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
                  <Speaker className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="section-label">Ostatnia wymiana</div>
                  <div className="text-[12.5px] text-[var(--muted)]">
                    {question ? "Twoje polecenie i odpowiedź SHADOW" : "Zacznij mówić albo wpisz polecenie"}
                  </div>
                </div>
              </div>

              {question ? (
                <div className="mt-3 flex justify-end">
                  <div className="chat-bubble user">{question}</div>
                </div>
              ) : null}

              {state === "thinking" ? (
                <div className="mt-3 flex items-start gap-2.5">
                  <div className="chat-bubble shadow flex items-center gap-2.5">
                    <span className="typing-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="text-[13px] text-[var(--muted)]">SHADOW myśli…</span>
                  </div>
                </div>
              ) : null}

              {reply ? (
                <div className="mt-3 flex flex-col gap-1.5">
                  <div className="chat-bubble shadow max-w-full">{reply}</div>
                  <div className="flex flex-wrap items-center gap-1.5 pl-1">
                    {persona ? (
                      <PersonaPill name={findPersonaByIdOrName(persona)?.name ?? persona} />
                    ) : null}
                    {mode ? <Badge tone="primary">tryb: {mode}</Badge> : null}
                    {incognito ? (
                      <Badge tone="amber">
                        <Shield className="mr-1 inline h-3 w-3" />
                        incognito
                      </Badge>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {!question && state === "idle" ? (
                <p className="mt-3 text-[13px] leading-relaxed text-[var(--muted)]">
                  Np. „SHADOW, co słychać w newsach o AI?”, „Przygotuj listę zadań na dziś”,
                  „Sprawdź status systemu”. Odpowiedź może zostać przeczytana na głos.
                </p>
              ) : null}
            </Panel>

            <Panel className="panel-pad">
              <form onSubmit={submitText} className="flex flex-col gap-2.5">
                <label htmlFor="voice-text" className="field-label">
                  Albo wpisz polecenie tekstem
                </label>
                <div className="flex items-end gap-2">
                  <textarea
                    id="voice-text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        if (textInput.trim()) {
                          const t = textInput.trim();
                          setTextInput("");
                          void ask(t);
                        }
                      }
                    }}
                    rows={2}
                    maxLength={1500}
                    placeholder="Wpisz polecenie dla SHADOW…"
                    className="textarea min-h-[64px]"
                  />
                  <Btn
                    type="submit"
                    variant="primary"
                    icon={<Send className="h-4 w-4" />}
                    disabled={!textInput.trim() || state === "thinking"}
                  >
                    Wyślij
                  </Btn>
                </div>
              </form>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--muted)]">
                <span>
                  Język rozpoznawania i mowy: <strong className="text-[var(--text-2)]">{SPEECH_LANG[language]}</strong>
                </span>
                <Link to="/chat" className="inline-flex items-center gap-1 font-semibold text-[var(--primary-3)] hover:underline">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Pełny czat z trybami filarów
                </Link>
              </div>
            </Panel>

            {ttsSupported ? (
              <Note>
                Awatar i synteza mowy (Web Speech API) to funkcja przeglądarki. Pełny asystent głosowy z
                budzeniem „Shadow”, Bluetooth i Voiceprint działa w aplikacji Android — tam też odblokujesz Sejf.
              </Note>
            ) : (
              <Note tone="amber">
                Ta przeglądarka nie wspiera syntezy mowy — odpowiedzi będą tylko tekstowe.
              </Note>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
