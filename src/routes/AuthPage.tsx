import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useShadow } from "@/lib/shadow-store";
import { errorMessage } from "@/lib/shadow-api";
import { cn } from "@/lib/cn";
import { Badge, Btn, Field, Note, Panel } from "@/components/shadow/shared";
import { ShadowOrb, ShadowHood } from "@/components/shadow/visuals";

type Mode = "login" | "register" | "forgot";
type RegisterStep = "form" | "code";
type ForgotStep = "form" | "reset";

const EMAIL_RE = /^[^@\s]{1,64}@[^@\s]{1,120}\.[A-Za-z]{2,24}$/;
const MIN_PASSWORD = 8;

function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Hasło musi mieć co najmniej ${MIN_PASSWORD} znaków.`;
  if (pw.length > 128) return "Hasło jest zbyt długie (maks. 128 znaków).";
  return null;
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        className="input pr-11"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        required
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-white/5 hover:text-[var(--text)]"
        aria-label={show ? "Ukryj hasło" : "Pokaż hasło"}
        tabIndex={-1}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AuthPage() {
  const { isLoggedIn, user, login, register, verifyRegister, resendCode, forgotPassword, resetPassword, logout } =
    useShadow();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // rejestracja
  const [regStep, setRegStep] = useState<RegisterStep>("form");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPassword2, setRegPassword2] = useState("");
  const [regCode, setRegCode] = useState("");
  const [regCooldown, setRegCooldown] = useState(0);

  // reset hasła
  const [forgotStep, setForgotStep] = useState<ForgotStep>("form");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [forgotCooldown, setForgotCooldown] = useState(0);

  // licznik cooldownu ponownego wysłania kodu (60 s wg backendu)
  useEffect(() => {
    if (regCooldown <= 0) return;
    const t = window.setInterval(() => setRegCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [regCooldown]);
  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const t = window.setInterval(() => setForgotCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [forgotCooldown]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  const afterAuth = (message: string) => {
    toast.success(message);
    navigate({ to: "/", replace: true });
  };

  /* --------------------------------------------------------------- logowanie */
  const submitLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const email = loginEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      setError("Podaj poprawny adres e-mail.");
      return;
    }
    if (!loginPassword) {
      setError("Podaj hasło.");
      return;
    }
    setBusy(true);
    try {
      await login(email, loginPassword);
      afterAuth("Zalogowano. Witaj w SHADOW.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------- rejestracja krok 1 */
  const submitRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const name = regName.trim();
    const email = regEmail.trim().toLowerCase();
    if (name.length < 2) {
      setError("Podaj imię (min. 2 znaki).");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setError("Podaj poprawny adres e-mail.");
      return;
    }
    const pwProblem = passwordProblem(regPassword);
    if (pwProblem) {
      setError(pwProblem);
      return;
    }
    if (regPassword !== regPassword2) {
      setError("Hasła nie są identyczne.");
      return;
    }
    setBusy(true);
    try {
      await register(name, email, regPassword);
      setRegStep("code");
      setRegCode("");
      setRegCooldown(60);
      setInfo("Wysłaliśmy 6-cyfrowy kod na Twój adres e-mail. Kod jest ważny 15 minut.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------- rejestracja krok 2 */
  const submitRegisterCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const code = regCode.replace(/\D/g, "").slice(0, 6);
    if (code.length !== 6) {
      setError("Kod składa się z 6 cyfr.");
      return;
    }
    setBusy(true);
    try {
      await verifyRegister(regEmail.trim().toLowerCase(), code);
      afterAuth("Konto aktywowane. Witaj w SHADOW.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resendRegister = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await resendCode(regEmail.trim().toLowerCase());
      setRegCooldown(60);
      setInfo("Jeśli konto oczekuje na weryfikację, wysłaliśmy nowy kod.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------------ reset hasła 1 */
  const submitForgot = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const email = forgotEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      setError("Podaj poprawny adres e-mail.");
      return;
    }
    setBusy(true);
    try {
      await forgotPassword(email);
      setForgotStep("reset");
      setForgotCode("");
      setNewPassword("");
      setNewPassword2("");
      setForgotCooldown(60);
      setInfo(
        "Jeśli konto z tym adresem istnieje, wysłaliśmy kod do ustawienia nowego hasła (ważny 15 minut).",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------------ reset hasła 2 */
  const submitReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const code = forgotCode.replace(/\D/g, "").slice(0, 6);
    if (code.length !== 6) {
      setError("Kod składa się z 6 cyfr.");
      return;
    }
    const pwProblem = passwordProblem(newPassword);
    if (pwProblem) {
      setError(pwProblem);
      return;
    }
    if (newPassword !== newPassword2) {
      setError("Hasła nie są identyczne.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(forgotEmail.trim().toLowerCase(), code, newPassword);
      afterAuth("Hasło zmienione. Zalogowano na konto.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resendForgot = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await forgotPassword(forgotEmail.trim().toLowerCase());
      setForgotCooldown(60);
      setInfo("Jeśli konto istnieje, wysłaliśmy nowy kod resetu.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /* ---------------------------------------------------------- już zalogowany */
  if (isLoggedIn) {
    return (
      <div className="mx-auto max-w-xl">
        <Panel className="panel-pad text-center" glow>
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-extrabold tracking-wide text-[var(--text)]">
            Jesteś zalogowany
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-2)]">
            {user?.name ? `${user.name} · ` : ""}
            {user?.email}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {user?.verified ? <Badge tone="green">e-mail potwierdzony</Badge> : null}
            {user?.role ? <Badge tone={user.is_owner ? "primary" : user.is_admin ? "blue" : "muted"}>{user.role}</Badge> : null}
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/" className="btn btn-primary">
              Przejdź do Command Center
            </Link>
            <Link to="/profile" className="btn btn-outline">
              Profil
            </Link>
            <Btn variant="ghost" onClick={() => void logout()}>
              Wyloguj
            </Btn>
          </div>
        </Panel>
      </div>
    );
  }

  /* ------------------------------------------------------------------- formularz */
  const tabs = useMemo(
    () =>
      [
        { id: "login" as const, label: "Zaloguj się", icon: LogIn },
        { id: "register" as const, label: "Utwórz konto", icon: UserPlus },
        { id: "forgot" as const, label: "Reset hasła", icon: KeyRound },
      ],
    [],
  );

  return (
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1fr_1.05fr] lg:items-stretch">
      {/* ------------------------------------------------------------ PANEL MARKI */}
      <section className="hero relative hidden min-h-[560px] overflow-hidden lg:block">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div
            className="absolute left-1/2 top-[42%] h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-3xl"
            style={{ background: "var(--glow)" }}
          />
          <ShadowOrb size={230} emblem className="absolute left-1/2 top-[30%] -translate-x-1/2 -translate-y-1/2 opacity-90" />
          <ShadowHood className="absolute -bottom-24 left-1/2 h-[420px] w-[400px] -translate-x-1/2 opacity-95 drop-shadow-[0_24px_60px_rgba(0,0,0,.75)]" />
        </div>
        <div className="relative z-10 flex h-full flex-col justify-between p-8">
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-[var(--border-strong)] bg-[rgba(6,5,14,.55)] px-3.5 py-1.5 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--primary-3)", boxShadow: "0 0 10px var(--glow)" }} />
            <span className="font-ui text-[11.5px] font-bold uppercase tracking-[0.22em] text-[var(--text-2)]">
              RECYKTRONIX · SHADOW AI
            </span>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[rgba(6,5,14,.72)] p-5 backdrop-blur">
            <h2 className="font-display text-[20px] font-extrabold tracking-wide text-[var(--text)]">
              Jedno konto. Cała moc SHADOW.
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-2)]">
              9 filarów, 25 person i 3 moduły techniczne. Czat z historią, wspólna pamięć, zgody
              operatora, SHADOW MINING i ustawienia — zsynchronizowane z aplikacją mobilną.
            </p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[12.5px] text-[var(--text-2)]">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--primary-3)]" />
                To samo konto co w aplikacji SHADOW na Androidzie
              </li>
              <li className="flex items-center gap-2">
                <MailCheck className="h-4 w-4 shrink-0 text-[var(--primary-3)]" />
                Rejestracja e-mail + hasło + kod weryfikacyjny
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--primary-3)]" />
                Hasła hashowane PBKDF2 — serwer nigdy nie widzi ich jawnie
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- FORMULARZ */}
      <Panel className="panel-pad flex flex-col gap-4" glow>
        <div>
          <div className="section-label mb-1">Konto operatora</div>
          <h1 className="font-display text-[24px] font-extrabold leading-tight tracking-wide text-[var(--text)]">
            {mode === "login" ? "Zaloguj się do SHADOW" : mode === "register" ? "Utwórz konto w SHADOW" : "Odzyskaj dostęp"}
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-2)]">
            {mode === "login"
              ? "Użyj e-maila i hasła z rejestracji (tych samych co w aplikacji mobilnej)."
              : mode === "register"
                ? "Podaj imię, e-mail i hasło. Na e-mail przyjdzie 6-cyfrowy kod aktywacyjny ważny 15 minut."
                : "Wyślemy kod na e-mail. Po jego podaniu ustawisz nowe hasło — stara sesja zostanie wylogowana."}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Tryb konta">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(t.id)}
                className={cn("btn btn-sm", active ? "btn-soft" : "btn-ghost")}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <Note tone="red">
            <span role="alert">{error}</span>
          </Note>
        ) : null}
        {info ? (
          <Note tone="blue" icon={<MailCheck className="h-4 w-4" />}>
            {info}
          </Note>
        ) : null}

        {/* ------------------------------------------------------------ LOGIN */}
        {mode === "login" ? (
          <form onSubmit={submitLogin} className="flex flex-col gap-3.5" noValidate>
            <Field label="E-mail">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                <input
                  type="email"
                  className="input pl-10"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="twoj@email.pl"
                  autoComplete="email"
                  inputMode="email"
                  disabled={busy}
                  required
                />
              </div>
            </Field>
            <Field label="Hasło">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                <div className="[&_input]:pl-10">
                  <PasswordInput
                    id="login-password"
                    value={loginPassword}
                    onChange={setLoginPassword}
                    placeholder="Twoje hasło"
                    autoComplete="current-password"
                    disabled={busy}
                  />
                </div>
              </div>
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                className="text-[12.5px] font-semibold text-[var(--primary-3)] hover:underline"
                onClick={() => switchMode("forgot")}
              >
                Nie pamiętam hasła
              </button>
              <span className="text-[11.5px] text-[var(--muted)]">Po 10 nieudanych próbach konto jest chwilowo blokowane.</span>
            </div>
            <Btn type="submit" variant="primary" size="lg" loading={busy} icon={<LogIn className="h-4 w-4" />}>
              Zaloguj się
            </Btn>
            <p className="text-center text-[12.5px] text-[var(--muted)]">
              Nie masz konta?{" "}
              <button type="button" className="font-semibold text-[var(--primary-3)] hover:underline" onClick={() => switchMode("register")}>
                Utwórz konto
              </button>
            </p>
          </form>
        ) : null}

        {/* --------------------------------------------------------- REJESTRACJA */}
        {mode === "register" && regStep === "form" ? (
          <form onSubmit={submitRegister} className="flex flex-col gap-3.5" noValidate>
            <Field label="Imię" hint="Widoczne w profilu i powitaniu (min. 2 znaki).">
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                <input
                  type="text"
                  className="input pl-10"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Np. Aleksandra"
                  autoComplete="given-name"
                  maxLength={80}
                  disabled={busy}
                  required
                />
              </div>
            </Field>
            <Field label="E-mail" hint="Na ten adres przyjdzie kod weryfikacyjny.">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                <input
                  type="email"
                  className="input pl-10"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="twoj@email.pl"
                  autoComplete="email"
                  inputMode="email"
                  disabled={busy}
                  required
                />
              </div>
            </Field>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Hasło" hint="Min. 8 znaków.">
                <PasswordInput
                  id="reg-password"
                  value={regPassword}
                  onChange={setRegPassword}
                  placeholder="Minimum 8 znaków"
                  autoComplete="new-password"
                  disabled={busy}
                />
              </Field>
              <Field label="Powtórz hasło">
                <PasswordInput
                  id="reg-password2"
                  value={regPassword2}
                  onChange={setRegPassword2}
                  placeholder="To samo hasło"
                  autoComplete="new-password"
                  disabled={busy}
                />
              </Field>
            </div>
            {regPassword && regPassword2 && regPassword !== regPassword2 ? (
              <p className="text-[12px] text-[var(--red)]">Hasła nie są identyczne.</p>
            ) : null}
            <Btn type="submit" variant="primary" size="lg" loading={busy} icon={<UserPlus className="h-4 w-4" />}>
              Wyślij kod weryfikacyjny
            </Btn>
            <p className="text-center text-[12.5px] text-[var(--muted)]">
              Masz już konto?{" "}
              <button type="button" className="font-semibold text-[var(--primary-3)] hover:underline" onClick={() => switchMode("login")}>
                Zaloguj się
              </button>
            </p>
          </form>
        ) : null}

        {mode === "register" && regStep === "code" ? (
          <form onSubmit={submitRegisterCode} className="flex flex-col gap-3.5" noValidate>
            <div className="rounded-xl border border-[var(--border)] bg-[rgba(6,5,14,.45)] px-3.5 py-3 text-[13px] text-[var(--text-2)]">
              Kod wysłaliśmy na <strong className="text-[var(--text)]">{regEmail.trim().toLowerCase()}</strong>.
              Sprawdź skrzynkę (także folder spam).
            </div>
            <Field label="Kod weryfikacyjny (6 cyfr)" hint="Ważny 15 minut, jednorazowy. Maks. 5 prób.">
              <input
                type="text"
                className="input text-center font-mono text-[22px] tracking-[0.45em]"
                value={regCode}
                onChange={(e) => setRegCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={busy}
                autoFocus
                required
              />
            </Field>
            <Btn
              type="submit"
              variant="primary"
              size="lg"
              loading={busy}
              disabled={regCode.length !== 6}
              icon={<ShieldCheck className="h-4 w-4" />}
            >
              Potwierdź i aktywuj konto
            </Btn>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12.5px] text-[var(--text-2)] hover:text-[var(--text)]"
                onClick={() => {
                  setRegStep("form");
                  setError(null);
                  setInfo(null);
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Wróć / zmień dane
              </button>
              <Btn
                type="button"
                variant="ghost"
                size="sm"
                loading={busy && regCooldown === 0}
                disabled={regCooldown > 0 || busy}
                onClick={() => void resendRegister()}
              >
                {regCooldown > 0 ? `Wyślij nowy kod (${regCooldown} s)` : "Wyślij nowy kod"}
              </Btn>
            </div>
          </form>
        ) : null}

        {/* ------------------------------------------------------- RESET HASŁA */}
        {mode === "forgot" && forgotStep === "form" ? (
          <form onSubmit={submitForgot} className="flex flex-col gap-3.5" noValidate>
            <Field label="E-mail konta" hint="Dla bezpieczeństwa odpowiedź jest taka sama dla istniejących i nieistniejących kont.">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                <input
                  type="email"
                  className="input pl-10"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="twoj@email.pl"
                  autoComplete="email"
                  inputMode="email"
                  disabled={busy}
                  required
                />
              </div>
            </Field>
            <Btn type="submit" variant="primary" size="lg" loading={busy} icon={<KeyRound className="h-4 w-4" />}>
              Wyślij kod resetujący
            </Btn>
            <p className="text-center text-[12.5px] text-[var(--muted)]">
              Pamiętasz hasło?{" "}
              <button type="button" className="font-semibold text-[var(--primary-3)] hover:underline" onClick={() => switchMode("login")}>
                Wróć do logowania
              </button>
            </p>
          </form>
        ) : null}

        {mode === "forgot" && forgotStep === "reset" ? (
          <form onSubmit={submitReset} className="flex flex-col gap-3.5" noValidate>
            <div className="rounded-xl border border-[var(--border)] bg-[rgba(6,5,14,.45)] px-3.5 py-3 text-[13px] text-[var(--text-2)]">
              Jeśli konto <strong className="text-[var(--text)]">{forgotEmail.trim().toLowerCase()}</strong> istnieje,
              kod resetu jest już w drodze.
            </div>
            <Field label="Kod z e-maila (6 cyfr)">
              <input
                type="text"
                className="input text-center font-mono text-[22px] tracking-[0.45em]"
                value={forgotCode}
                onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={busy}
                required
              />
            </Field>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Nowe hasło" hint="Min. 8 znaków.">
                <PasswordInput
                  id="forgot-new"
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="Nowe hasło"
                  autoComplete="new-password"
                  disabled={busy}
                />
              </Field>
              <Field label="Powtórz nowe hasło">
                <PasswordInput
                  id="forgot-new2"
                  value={newPassword2}
                  onChange={setNewPassword2}
                  placeholder="To samo hasło"
                  autoComplete="new-password"
                  disabled={busy}
                />
              </Field>
            </div>
            {newPassword && newPassword2 && newPassword !== newPassword2 ? (
              <p className="text-[12px] text-[var(--red)]">Hasła nie są identyczne.</p>
            ) : null}
            <Btn
              type="submit"
              variant="primary"
              size="lg"
              loading={busy}
              disabled={forgotCode.length !== 6}
              icon={<ShieldCheck className="h-4 w-4" />}
            >
              Ustaw nowe hasło i zaloguj
            </Btn>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12.5px] text-[var(--text-2)] hover:text-[var(--text)]"
                onClick={() => {
                  setForgotStep("form");
                  setError(null);
                  setInfo(null);
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Zmień e-mail
              </button>
              <Btn
                type="button"
                variant="ghost"
                size="sm"
                loading={busy && forgotCooldown === 0}
                disabled={forgotCooldown > 0 || busy}
                onClick={() => void resendForgot()}
              >
                {forgotCooldown > 0 ? `Wyślij nowy kod (${forgotCooldown} s)` : "Wyślij nowy kod"}
              </Btn>
            </div>
          </form>
        ) : null}

        <p className="border-t border-[var(--border)] pt-3 text-[11.5px] leading-relaxed text-[var(--muted)]">
          Bezpieczeństwo: połączenie HTTPS, hasła hashowane PBKDF2-SHA256 z losową solą, kody jednorazowe
          hashowane SHA-256 z limitem prób. Przeglądarka przechowuje wyłącznie token sesji operatora.
        </p>
      </Panel>
    </div>
  );
}
