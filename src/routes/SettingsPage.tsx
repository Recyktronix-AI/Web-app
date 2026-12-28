import { useEffect, useState } from "react";
import {
  Brain,
  Check,
  EyeOff,
  Globe2,
  Info,
  Languages,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { THEMES, LANGUAGES, type LanguageCode, type ThemeId } from "@/lib/shadow-domain";
import { cn } from "@/lib/cn";
import { Badge, Btn, Field, LoginGate, Note, PageHead, Panel, PanelHeader, Spinner, Toggle } from "@/components/shadow/shared";
import { UserConnectionsPanel } from "@/components/shadow/UserConnectionsPanel";
import { isAutoUpdateEnabled, setAutoUpdateEnabled } from "@/lib/auto-update";

const THEME_SWATCH: Record<ThemeId, [string, string, string]> = {
  "shadow-original": ["#0a0716", "#a855f7", "#38bdf8"],
  "eco-green": ["#06100c", "#22c55e", "#a3e635"],
  "cyber-amber": ["#0d0905", "#f59e0b", "#38bdf8"],
};

export function SettingsPage() {
  const {
    isLoggedIn,
    theme,
    setTheme,
    language,
    setLanguage,
    reducedMotion,
    setReducedMotion,
    incognito,
    setIncognito,
  } = useShadow();

  const [voiceGender, setVoiceGender] = useState<"F" | "M">("F");
  const [memoryPrompt, setMemoryPrompt] = useState("");
  const [loadedFromServer, setLoadedFromServer] = useState(false);
  const [loadingServer, setLoadingServer] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [savingMemory, setSavingMemory] = useState(false);
  const [savingVoice, setSavingVoice] = useState(false);
  const [autoUpdate, setAutoUpdate] = useState<boolean>(() => isAutoUpdateEnabled());

  const changeAutoUpdate = (next: boolean) => {
    setAutoUpdate(next);
    setAutoUpdateEnabled(next);
    toast.success(next ? "Auto-aktualizacja włączona." : "Auto-aktualizacja wyłączona.");
  };

  // Wczytaj preferencje konta (te same, co w aplikacji Android).
  useEffect(() => {
    if (!isLoggedIn) {
      setLoadedFromServer(false);
      return;
    }
    let alive = true;
    setLoadingServer(true);
    setServerError(null);
    api
      .getSettings()
      .then((res) => {
        if (!alive) return;
        const s = res.settings ?? {};
        if (String(s.voice_gender).toUpperCase() === "M") setVoiceGender("M");
        else setVoiceGender("F");
        setMemoryPrompt(typeof s.memory_prompt === "string" ? s.memory_prompt : "");
        setLoadedFromServer(true);
      })
      .catch((err) => {
        if (alive) setServerError(errorMessage(err));
      })
      .finally(() => {
        if (alive) setLoadingServer(false);
      });
    return () => {
      alive = false;
    };
  }, [isLoggedIn]);

  const saveServer = async (
    patch: Record<string, unknown>,
    label: string,
    setBusy?: (v: boolean) => void,
  ) => {
    if (!isLoggedIn) return;
    setBusy?.(true);
    try {
      await api.saveSettings({ ...patch, theme: theme === "shadow-original" ? "DARK" : theme === "eco-green" ? "GREEN" : "AMBER" });
      toast.success(label);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy?.(false);
    }
  };

  const changeIncognito = (next: boolean) => {
    setIncognito(next);
    if (isLoggedIn) {
      void api
        .saveSettings({ incognito: next })
        .then(() => toast.success(next ? "Incognito włączone (zapisane na koncie)." : "Incognito wyłączone (zapisane na koncie)."))
        .catch((err) => toast.error(errorMessage(err)));
    } else {
      toast.success(next ? "Incognito włączone w tej przeglądarce." : "Incognito wyłączone.");
    }
  };

  const changeTheme = (next: ThemeId) => {
    setTheme(next);
    if (isLoggedIn) {
      const mapped = next === "shadow-original" ? "DARK" : next === "eco-green" ? "GREEN" : "AMBER";
      void api.saveSettings({ theme: mapped }).catch(() => {
        /* motyw lokalny i tak zapisany; błąd sieci nie blokuje UI */
      });
    }
  };

  const changeVoice = (next: "F" | "M") => {
    setVoiceGender(next);
    if (isLoggedIn) {
      setSavingVoice(true);
      void api
        .saveSettings({ voice_gender: next })
        .then(() => toast.success("Głos awatara zapisany na koncie."))
        .catch((err) => toast.error(errorMessage(err)))
        .finally(() => setSavingVoice(false));
    } else {
      toast.success("Wybór głosu zapisany tylko w tej przeglądarce (zaloguj się, aby zapisać na koncie).");
    }
  };

  const saveMemoryPrompt = async () => {
    if (!isLoggedIn) return;
    setSavingMemory(true);
    try {
      await api.saveSettings({ memory_prompt: memoryPrompt.trim().slice(0, 2000) });
      toast.success("Polecenie pamięci zapisane.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingMemory(false);
    }
  };

  const reloadServer = () => {
    if (!isLoggedIn) return;
    setLoadingServer(true);
    setServerError(null);
    api
      .getSettings()
      .then((res) => {
        const s = res.settings ?? {};
        setVoiceGender(String(s.voice_gender).toUpperCase() === "M" ? "M" : "F");
        setMemoryPrompt(typeof s.memory_prompt === "string" ? s.memory_prompt : "");
        setLoadedFromServer(true);
        toast.success("Ustawienia konta odświeżone.");
      })
      .catch((err) => setServerError(errorMessage(err)))
      .finally(() => setLoadingServer(false));
  };

  return (
    <div>
      <PageHead
        eyebrow="Konfiguracja · operator"
        title="Ustawienia"
        subtitle="Wygląd, język, prywatność i zachowanie pamięci. Motyw, język, ograniczenie ruchu i incognito działają od razu w tej przeglądarce; incognito, głos awatara i polecenie pamięci synchronizują się z kontem (to samo konto co w APK)."
        actions={
          isLoggedIn ? (
            <Btn
              variant="outline"
              size="sm"
              icon={<RefreshCw className={cn("h-3.5 w-3.5", loadingServer && "animate-spin")} />}
              onClick={reloadServer}
              disabled={loadingServer}
            >
              Odśwież z konta
            </Btn>
          ) : (
            <Badge tone="muted">tryb gościa — ustawienia lokalne</Badge>
          )
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        {/* -------------------------------------------------------------- WYGLĄD */}
        <Panel className="panel-pad">
          <PanelHeader
            icon={<Palette className="h-5 w-5" />}
            title="Motyw"
            subtitle="Trzy palety na wspólnym grafitowym tle"
            right={<Badge tone="primary">{THEMES.find((t) => t.id === theme)?.name ?? theme}</Badge>}
          />
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Motyw">
            {THEMES.map((t) => {
              const active = theme === t.id;
              const sw = THEME_SWATCH[t.id];
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => changeTheme(t.id)}
                  className={cn(
                    "relative flex flex-col gap-2.5 rounded-2xl border p-3.5 text-left transition",
                    active
                      ? "border-[var(--border-strong)] bg-[var(--purple-bg)] shadow-[0_0_0_2px_var(--glow-soft)]"
                      : "border-[var(--border)] bg-[rgba(255,255,255,.02)] hover:border-[var(--border-strong)]",
                  )}
                >
                  <div
                    className="relative h-20 w-full overflow-hidden rounded-xl border border-[var(--border)]"
                    style={{ background: `radial-gradient(120px 80px at 80% 0%, ${sw[1]}55, transparent 70%), ${sw[0]}` }}
                    aria-hidden="true"
                  >
                    <span
                      className="absolute left-3 top-3 h-9 w-9 rounded-full"
                      style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${sw[1]} 35%, #1a0f33 80%)`, boxShadow: `0 0 24px ${sw[1]}` }}
                    />
                    <span className="absolute bottom-3 right-3 h-2 w-14 rounded-full" style={{ background: sw[2] }} />
                    <span className="absolute bottom-6 right-3 h-2 w-9 rounded-full" style={{ background: sw[1] }} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-ui text-[13.5px] font-bold uppercase tracking-[0.1em] text-[var(--text)]">
                      {t.name}
                    </span>
                    <span
                      className={cn(
                        "grid h-5 w-5 place-items-center rounded-full border",
                        active ? "border-transparent bg-[var(--primary)] text-white" : "border-[var(--border-strong)] text-transparent",
                      )}
                      aria-hidden="true"
                    >
                      <Check className="h-3 w-3" />
                    </span>
                  </div>
                  <span className="text-[11.5px] leading-snug text-[var(--muted)]">{t.description}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[rgba(255,255,255,.02)] p-4">
            <Toggle
              checked={reducedMotion}
              onChange={setReducedMotion}
              label={
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
                  Ogranicz animacje
                </span>
              }
              description="Wyłącza obracające się kule, fale i pulsowanie — przydatne przy wrażliwości na ruch lub słabszym sprzęcie."
            />
          </div>

          <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[rgba(255,255,255,.02)] p-4">
            <Toggle
              checked={autoUpdate}
              onChange={changeAutoUpdate}
              label="Auto-aktualizacja strony"
              description="Strona co 45 s sprawdza, czy jest nowsza wersja, i sama się przeładowuje po wdrożeniu. Wyłącz, jeśli nie chcesz automatycznego odświeżania (wtedy odświeżaj ręcznie Ctrl+Shift+R)."
            />
          </div>
        </Panel>

        {/* -------------------------------------------------------- JĘZYK I GŁOS */}
        <Panel className="panel-pad">
          <PanelHeader
            icon={<Languages className="h-5 w-5" />}
            title="Język i głos"
            subtitle="Język interfejsu oraz płeć głosu awatara"
            right={<Badge tone="blue">{LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? language}</Badge>}
          />
          <div className="flex flex-col gap-4">
            <Field label="Język interfejsu i rozmów" hint="Wysyłany do backendu w polu lang (preferowany język odpowiedzi).">
              <div className="relative">
                <Globe2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                <select
                  className="select pl-10"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel} ({l.code.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>
            </Field>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="field-label">
                  <Volume2 className="mr-1.5 inline h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
                  Głos awatara (APK / TTS)
                </span>
                {isLoggedIn ? (
                  <Badge tone={voiceGender === "F" ? "pink" : "blue"}>{voiceGender === "F" ? "żeński" : "męski"}</Badge>
                ) : (
                  <Badge tone="muted">tylko lokalnie</Badge>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Głos awatara">
                {(
                  [
                    { v: "F", label: "Female", sub: "głos żeński" },
                    { v: "M", label: "Male", sub: "głos męski" },
                  ] as const
                ).map((opt) => {
                  const active = voiceGender === opt.v;
                  return (
                    <button
                      key={opt.v}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={savingVoice}
                      onClick={() => changeVoice(opt.v)}
                      className={cn(
                        "flex flex-col items-start gap-0.5 rounded-xl border px-3.5 py-3 text-left transition",
                        active
                          ? "border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--text)] shadow-[0_0_0_2px_var(--glow-soft)]"
                          : "border-[var(--border)] bg-[rgba(255,255,255,.02)] text-[var(--text-2)] hover:border-[var(--border-strong)]",
                      )}
                    >
                      <span className="font-ui text-[13.5px] font-bold uppercase tracking-[0.1em]">{opt.label}</span>
                      <span className="text-[11.5px] text-[var(--muted)]">{opt.sub}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--muted)]">
                To preferencja konta używana przez aplikację mobilną i syntezę odpowiedzi; przeglądarkowe
                czytanie odpowiedzi na stronie Głos korzysta z systemowego głosu dla wybranego języka.
              </p>
            </div>

            {!isLoggedIn ? (
              <Note tone="amber" icon={<Info className="h-4 w-4" />}>
                Jesteś w trybie gościa — zmiany zostaną zapisane tylko w tej przeglądarce. Zaloguj się, aby
                zsynchronizować je z kontem.
              </Note>
            ) : null}
          </div>
        </Panel>

        {/* ---------------------------------------------------------- PRYWATNOŚĆ */}
        <Panel className="panel-pad">
          <PanelHeader
            icon={<EyeOff className="h-5 w-5" />}
            title="Prywatność"
            subtitle="Incognito i dane sesji"
            right={<Badge tone={incognito ? "amber" : "green"}>{incognito ? "incognito ON" : "pamięć aktywna"}</Badge>}
          />
          <div className="rounded-2xl border border-[var(--border)] bg-[rgba(255,255,255,.02)] p-4">
            <Toggle
              checked={incognito}
              onChange={changeIncognito}
              label={
                <span className="inline-flex items-center gap-2">
                  <EyeOff className="h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
                  Tryb incognito
                </span>
              }
              description="Nowe rozmowy nie zapisują wpisów do wspólnej pamięci SHADOW. Ustawienie zapisuje się na koncie (też widoczne w APK) i jest respektowane przez backend."
            />
          </div>
          <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[rgba(255,255,255,.02)] p-4">
            <Toggle
              checked={reducedMotion}
              onChange={setReducedMotion}
              label="Ograniczone animacje"
              description="Skrót do ustawienia wyglądu z sekcji Motyw."
            />
          </div>
          <Note className="mt-3" icon={<ShieldCheck className="h-4 w-4" />}>
            Token sesji jest przechowywany wyłącznie w tej przeglądarce (localStorage). Wylogowanie unieważnia
            token po stronie serwera.
          </Note>
        </Panel>

        {/* -------------------------------------------------------- PAMIĘĆ / PROMPT */}
        <Panel className="panel-pad">
          <PanelHeader
            icon={<Brain className="h-5 w-5" />}
            title="Polecenie pamięci"
            subtitle="Dodatkowa instrukcja zapamiętywania (max 2000 znaków)"
            right={loadedFromServer ? <Badge tone="green">z konta</Badge> : <Badge tone="muted">—</Badge>}
          />
          {!isLoggedIn ? (
            <LoginGate
              title="Polecenie pamięci wymaga konta"
              text="Pole memory_prompt jest częścią ustawień konta (/api/apk/settings) i trafia do backendu SHADOW. Zaloguj się, aby je edytować."
            />
          ) : loadingServer && !loadedFromServer ? (
            <Spinner label="Wczytuję ustawienia konta…" />
          ) : serverError ? (
            <Note tone="red">{serverError}</Note>
          ) : (
            <>
              <Field
                label="Co SHADOW ma zapamiętywać?"
                hint="Np. „Zapisuj preferencje dotyczące raportów i kontrahentów; nie zapisuj danych wrażliwych.”"
              >
                <textarea
                  className="textarea min-h-[110px]"
                  value={memoryPrompt}
                  onChange={(e) => setMemoryPrompt(e.target.value.slice(0, 2000))}
                  placeholder="Dodatkowe wytyczne pamięci…"
                  maxLength={2000}
                />
              </Field>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] text-[var(--muted)]">{memoryPrompt.length}/2000 znaków</span>
                <div className="flex gap-2">
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setMemoryPrompt("");
                    }}
                    disabled={savingMemory || !memoryPrompt}
                  >
                    Wyczyść
                  </Btn>
                  <Btn
                    variant="primary"
                    size="sm"
                    loading={savingMemory}
                    icon={<Save className="h-3.5 w-3.5" />}
                    onClick={() => void saveMemoryPrompt()}
                  >
                    Zapisz na koncie
                  </Btn>
                </div>
              </div>
              {incognito ? (
                <Note tone="amber" className="mt-3">
                  Tryb incognito jest włączony — dopóki go nie wyłączysz, nowe rozmowy nie zapisują wpisów do pamięci.
                </Note>
              ) : null}
            </>
          )}
        </Panel>
      </div>
      <UserConnectionsPanel />
    </div>
  );
}
