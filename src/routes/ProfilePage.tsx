import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BadgeCheck,
  CreditCard,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Save,
  Shield,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, type LicenseInfo, type ProfileData } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { cn } from "@/lib/cn";
import {
  Badge,
  Btn,
  Field,
  LoginGate,
  Note,
  PageHead,
  Panel,
  PanelHeader,
  Spinner,
  Toggle,
} from "@/components/shadow/shared";

const ROLE_LABEL: Record<string, string> = {
  owner: "właściciel",
  admin: "administrator",
  user: "operator",
};

export function ProfilePage() {
  const { isLoggedIn, user, refreshUser, logout, incognito } = useShadow();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileData>({});
  const [license, setLicense] = useState<LicenseInfo | null>(null);
  const [licenseError, setLicenseError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    setLicenseError(null);
    try {
      const res = await api.getProfile();
      const p = res.profile ?? {};
      setProfile(p);
      setName(typeof p.name === "string" ? p.name : "");
      setPhone(typeof p.phone === "string" ? p.phone : "");
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
    try {
      const lic = await api.getLicense();
      setLicense(lic.license ?? {});
    } catch (err) {
      setLicenseError(errorMessage(err));
    }
  };

  useEffect(() => {
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const patch: { name?: string; phone?: string } = {
        name: name.trim().slice(0, 80),
        phone: phone.trim().slice(0, 40),
      };
      await api.saveProfile(patch);
      toast.success("Profil zapisany.");
      await refreshUser().catch(() => undefined);
      const res = await api.getProfile().catch(() => null);
      if (res?.profile) setProfile(res.profile);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!oldPassword) {
      toast.error("Podaj obecne hasło.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Nowe hasło musi mieć co najmniej 8 znaków.");
      return;
    }
    if (newPassword !== newPassword2) {
      toast.error("Nowe hasła nie są identyczne.");
      return;
    }
    if (newPassword === oldPassword) {
      toast.error("Nowe hasło musi różnić się od obecnego.");
      return;
    }
    setSavingPassword(true);
    try {
      await api.changePassword(oldPassword, newPassword);
      toast.success("Hasło zmienione.");
      setOldPassword("");
      setNewPassword("");
      setNewPassword2("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const doLogout = async () => {
    await logout();
    toast.success("Wylogowano.");
    navigate({ to: "/auth", replace: true });
  };

  if (!isLoggedIn) {
    return (
      <div>
        <PageHead eyebrow="Konto operatora" title="Profil" subtitle="Dane konta, licencja i bezpieczeństwo sesji." />
        <LoginGate
          title="Profil dostępny po zalogowaniu"
          text="Dane profilu (/api/apk/profile), licencja (/api/apk/license) i zmiana hasła wymagają sesji operatora. To samo konto działa w aplikacji SHADOW na Androidzie."
        />
      </div>
    );
  }

  const email = (typeof profile.email === "string" && profile.email) || user?.email || "";
  const displayName = (typeof profile.name === "string" && profile.name) || user?.name || "";
  const role = user?.role || "user";
  const licenseEntries = license ? Object.entries(license).filter(([k]) => k !== "modules") : [];
  const licenseModules = Array.isArray(license?.modules) ? (license!.modules as unknown[]).map(String) : [];

  return (
    <div>
      <PageHead
        eyebrow="Konto operatora"
        title="Profil"
        subtitle="Dane konta zsynchronizowane z aplikacją mobilną SHADOW: imię, telefon, licencja i hasło. E-mail konta jest widoczny poniżej."
        actions={
          <Btn
            variant="outline"
            size="sm"
            icon={<RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />}
            onClick={() => void load()}
            disabled={loading}
          >
            Odśwież
          </Btn>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        {/* ------------------------------------------------------------- PROFIL */}
        <div className="flex flex-col gap-4">
          <Panel className="panel-pad" glow>
            <div className="mb-5 flex flex-wrap items-center gap-4">
              <span
                className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[var(--border-strong)] font-display text-[22px] font-extrabold text-white"
                style={{
                  background: "linear-gradient(140deg, var(--primary) 0%, var(--primary-2) 100%)",
                  boxShadow: "0 14px 34px -16px var(--glow)",
                }}
                aria-hidden="true"
              >
                {(displayName || email || "?")
                  .split(/[\s@]+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? "")
                  .join("")}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[20px] font-extrabold tracking-wide text-[var(--text)]">
                  {displayName || "Operator"}
                </h2>
                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-[var(--muted)]">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{email || "—"}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone={user?.verified ? "green" : "amber"}>
                    {user?.verified ? (
                      <>
                        <BadgeCheck className="mr-1 inline h-3 w-3" />
                        e-mail potwierdzony
                      </>
                    ) : (
                      "e-mail niepotwierdzony"
                    )}
                  </Badge>
                  <Badge tone={role === "owner" ? "primary" : role === "admin" ? "blue" : "muted"}>
                    rola: {ROLE_LABEL[role] ?? role}
                  </Badge>
                  {typeof user?.user_id === "number" ? <Badge tone="muted">ID: {user.user_id}</Badge> : null}
                </div>
              </div>
            </div>

            {loading && !profile.name && !profile.email ? (
              <Spinner label="Wczytuję profil…" />
            ) : loadError ? (
              <Note tone="red">{loadError}</Note>
            ) : (
              <form onSubmit={saveProfile} className="flex flex-col gap-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Imię / nazwa" hint="Widoczne w powitaniu i profilu (max 80 znaków).">
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                      <input
                        type="text"
                        className="input pl-10"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={80}
                        placeholder="Twoje imię"
                        autoComplete="name"
                        disabled={savingProfile}
                      />
                    </div>
                  </Field>
                  <Field label="Telefon" hint="Opcjonalny, do kontaktów / powiadomień.">
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                      <input
                        type="tel"
                        className="input pl-10"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        maxLength={40}
                        placeholder="+48 …"
                        autoComplete="tel"
                        disabled={savingProfile}
                      />
                    </div>
                  </Field>
                </div>

                <Field label="E-mail konta" hint="E-mail służy do logowania i kodów weryfikacyjnych. Zmiana adresu jest dostępna w aplikacji mobilnej (konto → potwierdź nowy e-mail kodem).">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
                    <input type="email" className="input pl-10 opacity-70" value={email} readOnly disabled />
                  </div>
                </Field>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] text-[var(--muted)]">
                    {incognito ? "Incognito: włączone w tej sesji" : "Incognito: wyłączone"}
                  </span>
                  <Btn type="submit" variant="primary" loading={savingProfile} icon={<Save className="h-4 w-4" />}>
                    Zapisz profil
                  </Btn>
                </div>
              </form>
            )}
          </Panel>

          {/* ------------------------------------------------------- ZMIANA HASŁA */}
          <Panel className="panel-pad">
            <PanelHeader
              icon={<KeyRound className="h-5 w-5" />}
              title="Zmiana hasła"
              subtitle="Wymaga podania obecnego hasła"
              right={<Badge tone="muted">PBKDF2-SHA256</Badge>}
            />
            <form onSubmit={changePassword} className="flex flex-col gap-3.5" noValidate>
              <Field label="Obecne hasło">
                <input
                  type="password"
                  className="input"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Obecne hasło"
                  disabled={savingPassword}
                  required
                />
              </Field>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Nowe hasło" hint="Min. 8 znaków.">
                  <input
                    type="password"
                    className="input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Nowe hasło"
                    disabled={savingPassword}
                    required
                  />
                </Field>
                <Field label="Powtórz nowe hasło">
                  <input
                    type="password"
                    className="input"
                    value={newPassword2}
                    onChange={(e) => setNewPassword2(e.target.value)}
                    autoComplete="new-password"
                    placeholder="To samo hasło"
                    disabled={savingPassword}
                    required
                  />
                </Field>
              </div>
              {newPassword && newPassword2 && newPassword !== newPassword2 ? (
                <p className="text-[12px] text-[var(--red)]">Hasła nie są identyczne.</p>
              ) : null}
              <div className="flex justify-end">
                <Btn
                  type="submit"
                  variant="primary"
                  loading={savingPassword}
                  disabled={!oldPassword || newPassword.length < 8 || newPassword !== newPassword2}
                  icon={<Shield className="h-4 w-4" />}
                >
                  Zmień hasło
                </Btn>
              </div>
            </form>
            <Note className="mt-3">
              Nie znasz obecnego hasła? Wyloguj się i użyj „Reset hasła” na ekranie logowania — kod przyjdzie na e-mail.
            </Note>
          </Panel>
        </div>

        {/* ------------------------------------------------------- LICENCJA + SESJA */}
        <div className="flex flex-col gap-4">
          <Panel className="panel-pad">
            <PanelHeader
              icon={<CreditCard className="h-5 w-5" />}
              title="Licencja"
              subtitle="Plan i moduły przypisane do konta (/api/apk/license)"
              right={
                license?.plan ? (
                  <Badge tone="primary">plan: {String(license.plan)}</Badge>
                ) : licenseError ? (
                  <Badge tone="red">błąd</Badge>
                ) : (
                  <Badge tone="muted">—</Badge>
                )
              }
            />
            {licenseError ? (
              <Note tone="red">{licenseError}</Note>
            ) : !license ? (
              <Spinner label="Wczytuję licencję…" />
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  {licenseEntries.length === 0 ? (
                    <p className="text-[13px] text-[var(--muted)]">Backend nie zwrócił szczegółów licencji.</p>
                  ) : (
                    licenseEntries.map(([key, value]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-3.5 py-2.5"
                      >
                        <span className="font-ui text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                          {key.replace(/_/g, " ")}
                        </span>
                        <span className="min-w-0 truncate text-right text-[13px] font-semibold text-[var(--text)]">
                          {typeof value === "object" && value !== null ? JSON.stringify(value) : String(value)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                {licenseModules.length > 0 ? (
                  <div className="mt-4">
                    <div className="section-label mb-2">Moduły w licencji ({licenseModules.length})</div>
                    <div className="flex flex-wrap gap-1.5">
                      {licenseModules.map((m) => (
                        <span key={m} className="code-chip">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/integrations" className="btn btn-ghost btn-sm">
                    Integracje i moduły rdzenia
                  </Link>
                  <Link to="/settings" className="btn btn-ghost btn-sm">
                    Ustawienia konta
                  </Link>
                </div>
              </>
            )}
          </Panel>

          <Panel className="panel-pad">
            <PanelHeader icon={<Shield className="h-5 w-5" />} title="Sesja" subtitle="Zarządzanie dostępem do konta" />
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] p-3.5 text-[12.5px] leading-relaxed text-[var(--text-2)]">
                <div className="font-semibold text-[var(--text)]">Jesteś zalogowany jako {displayName || email}</div>
                <p className="mt-1 text-[var(--muted)]">
                  Token sesji jest ważny 30 dni i jest unieważniany po wylogowaniu lub zmianie hasła. To samo
                  konto działa w aplikacji SHADOW na Androidzie.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn variant="danger-soft" icon={<LogOut className="h-4 w-4" />} onClick={() => void doLogout()}>
                  Wyloguj się
                </Btn>
                <Link to="/" className="btn btn-ghost">
                  Wróć do startu
                </Link>
              </div>
            </div>
          </Panel>

          <Panel className="panel-soft p-4">
            <Toggle
              checked={Boolean(user?.verified)}
              onChange={() => undefined}
              disabled
              label="E-mail potwierdzony"
              description="Weryfikacja adresu odbywa się kodem przy rejestracji lub przez ponowne połączenie konta."
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
