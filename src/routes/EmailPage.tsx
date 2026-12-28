import { useMemo } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Inbox, Mail, RefreshCw, Send } from "lucide-react";
import { api } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData } from "@/lib/hooks";
import { cn } from "@/lib/cn";
import { updateUserPrefs, userStorageKey, useUserPrefs } from "@/lib/user-prefs";
import { Badge, Btn, Note, PageHead, Panel, Spinner, statusTone } from "@/components/shadow/shared";

/**
 * E-MAIL — skrzynka przez integrację backendu :8787 (ta sama, której używa APK).
 * Obsługa wielu skrzynek: użytkownik dodaje swoje adresy w Ustawieniach
 * („Moje połączenia”) i wybiera tutaj aktywną skrzynkę. Polecenia poczty idą przez czat.
 * Ten ekran nigdy nie zbiera haseł ani tokenów.
 */

export function EmailPage() {
  const { isLoggedIn, user } = useShadow();
  const navigate = useNavigate();
  const userKey = userStorageKey(user);
  const prefs = useUserPrefs(userKey);
  const activeMailbox =
    prefs.mailboxes.find((m) => m.id === prefs.activeMailboxId) ?? prefs.mailboxes[0] ?? null;

  const integrations = useAsyncData(() => api.getIntegrations(), [isLoggedIn], isLoggedIn);
  const tools = useAsyncData(() => api.getTools(), [isLoggedIn], isLoggedIn);
  const modules = useAsyncData(() => api.getModules(), [isLoggedIn], isLoggedIn);

  const gmail = integrations.data?.integrations?.gmail;
  const mailModule = useMemo(() => {
    const list = modules.data?.modules ?? [];
    return list.find((m) => /mail/i.test(`${m.id} ${m.name}`));
  }, [modules.data]);
  const mailTools = useMemo(() => {
    const list = tools.data?.tools ?? [];
    return list.filter((t) => /mail|email/i.test(`${t.name} ${t.description || ""}`));
  }, [tools.data]);

  const loading = integrations.loading || tools.loading || modules.loading;
  const connected = Boolean(gmail?.ok);

  const commands = useMemo(() => {
    const from = activeMailbox ? ` ze skrzynki ${activeMailbox.address}` : "";
    return [
      {
        label: "Odbierz pocztę",
        hint: activeMailbox ? `Skrzynka: ${activeMailbox.address}` : "Streszczenie najnowszych wiadomości",
        q: `Odbierz pocztę e-mail${from} i streść najważniejsze wiadomości.`,
        icon: Inbox,
      },
      {
        label: "Status poczty",
        hint: "Sprawdzenie integracji (email_status)",
        q: `Sprawdź status integracji poczty${from} (email_status).`,
        icon: RefreshCw,
      },
      {
        label: "Nowa wiadomość",
        hint: "Napisz maila — uzupełnij adresata i treść",
        q: `Napisz maila${from}: `,
        icon: Send,
      },
      {
        label: "Wyślij maila",
        hint: "Wyślij zredagowaną wiadomość",
        q: `Wyślij e-mail${from} na adres `,
        icon: Mail,
      },
    ];
  }, [activeMailbox]);

  const go = (q: string) => {
    navigate({ to: "/chat", search: { q } });
  };

  const reload = () => {
    integrations.reload();
    tools.reload();
    modules.reload();
  };

  return (
    <div>
      <PageHead
        eyebrow="Moduł · KOMUNIKACJA"
        title="E-MAIL"
        subtitle="Skrzynka przez integrację SHADOW (ta sama co w APK). Wiele skrzynek na koncie, status na żywo i szybkie polecenia poczty."
        actions={
          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <Btn
                variant="outline"
                size="sm"
                icon={<RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />}
                onClick={reload}
              >
                Odśwież
              </Btn>
            ) : null}
            <Badge tone={connected ? statusTone(true) : "muted"}>
              {connected ? "Gmail podłączony" : "niepodłączono"}
            </Badge>
          </div>
        }
      />

      {!isLoggedIn ? (
        <Note tone="amber" className="mb-4">
          Zaloguj się, aby sprawdzić status poczty i uruchamiać polecenia e-mail.
        </Note>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="flex flex-col gap-4">
          {/* MOJE SKRZYNKI — wybór aktywnej */}
          <Panel className="panel-pad">
            <div className="mb-3 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="section-label">Moje skrzynki</div>
                <h2 className="font-display text-[15px] font-bold tracking-[0.08em] text-[var(--text)]">
                  Wybierz aktywną skrzynkę
                </h2>
              </div>
              {prefs.mailboxes.length > 0 ? (
                <Badge tone="muted" className="ml-auto">
                  {prefs.mailboxes.length}
                </Badge>
              ) : null}
            </div>
            {prefs.mailboxes.length === 0 ? (
              <p className="text-[13px] leading-relaxed text-[var(--text-2)]">
                Nie masz jeszcze dodanych skrzynek. Dodaj swoje adresy w{" "}
                <Link to="/settings" className="font-semibold text-[var(--primary-3)] hover:underline">
                  Ustawieniach → Moje połączenia
                </Link>
                , a potem wybierz tutaj, z której skrzynki SHADOW ma czytać i wysyłać pocztę.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {prefs.mailboxes.map((m) => {
                  const active = activeMailbox?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        updateUserPrefs(userKey, (p) => ({ ...p, activeMailboxId: m.id }))
                      }
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition",
                        active
                          ? "border-[var(--border-strong)] bg-[var(--purple-bg)]"
                          : "border-[var(--border)] bg-[rgba(255,255,255,.025)] hover:border-[var(--border-strong)]",
                      )}
                      data-testid={`mailbox-${m.address}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-[var(--text)]">
                          {m.address}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--muted)]">
                          {m.label || "—"}
                        </span>
                      </span>
                      {active ? <Badge tone="primary">aktywna</Badge> : null}
                    </button>
                  );
                })}
                <Link
                  to="/settings"
                  className="mt-1 text-[11.5px] font-semibold text-[var(--primary-3)] hover:underline"
                >
                  Zarządzaj skrzynkami w Ustawieniach →
                </Link>
              </div>
            )}
          </Panel>

          {/* STATUS INTEGRACJI */}
          <Panel className="panel-pad">
            <div className="mb-3 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="section-label">Skrzynka e-mail</div>
                <h2 className="font-display text-[15px] font-bold tracking-[0.08em] text-[var(--text)]">
                  Status integracji (backend :8787)
                </h2>
              </div>
            </div>

            {!isLoggedIn ? (
              <p className="text-[13px] text-[var(--muted)]">
                Po zalogowaniu zobaczysz, czy Gmail jest podłączony do Twojego konta SHADOW.
              </p>
            ) : loading && !integrations.data ? (
              <Spinner label="Sprawdzam integracje poczty…" />
            ) : integrations.error ? (
              <Note tone="red">{integrations.error}</Note>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="panel-soft flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text)]">Gmail / skrzynka</div>
                    <div className="mt-0.5 break-words text-xs text-[var(--muted)]">
                      {gmail?.detail || "Backend nie zwrócił wpisu „gmail”."}
                    </div>
                  </div>
                  <Badge tone={gmail ? statusTone(gmail.ok) : "muted"}>
                    {gmail ? (gmail.ok ? "ok" : "brak") : "—"}
                  </Badge>
                </div>

                <div className="panel-soft flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text)]">Moduł MAIL (licencja)</div>
                    <div className="mt-0.5 break-words text-xs text-[var(--muted)]">
                      {mailModule
                        ? `${mailModule.name || mailModule.id} · plan ${mailModule.plan || "—"}`
                        : "Backend nie zwrócił modułu MAIL."}
                    </div>
                  </div>
                  <Badge tone={mailModule ? (mailModule.locked ? "amber" : statusTone(true)) : "muted"}>
                    {mailModule ? (mailModule.locked ? "zablokowany" : "aktywny") : "—"}
                  </Badge>
                </div>

                <div className="panel-soft p-3.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[var(--text)]">Narzędzia poczty w backendzie</div>
                    <Badge tone={mailTools.length ? statusTone(true) : "muted"}>{mailTools.length}</Badge>
                  </div>
                  {mailTools.length === 0 ? (
                    <div className="text-xs text-[var(--muted)]">
                      Backend nie zgłosił narzędzi email_* w /api/tools.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {mailTools.map((t) => (
                        <span key={t.name} className="code-chip" title={t.description || t.name}>
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {isLoggedIn && !loading && !connected ? (
              <Note tone="amber" className="mt-3">
                Gmail nie jest jeszcze podłączony po stronie serwera. Połączenie skrzynki robi się w
                backendzie :8787 (OAuth Google z zakresami odczyt + wysyłka, tokeny zapisane tylko na
                serwerze). Ten ekran nie zbiera haseł ani tokenów — po podłączeniu status zmieni się na
                „Gmail podłączony”, a polecenia obok zaczną działać.
              </Note>
            ) : null}
          </Panel>
        </div>

        <div className="flex flex-col gap-3">
          {/* SZYBKIE POLECENIA */}
          <Panel className="panel-pad">
            <h3 className="font-display text-[14px] font-bold uppercase tracking-[0.1em] text-[var(--text)]">
              Poczta przez czat
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--muted)]">
              Kliknij akcję — otworzy się czat z gotowym poleceniem
              {activeMailbox ? (
                <>
                  {" "}
                  dla skrzynki <strong className="text-[var(--text-2)]">{activeMailbox.address}</strong>
                </>
              ) : null}
              . Wyślij je, a backend wykona operację poczty (te same narzędzia co w APK).
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {commands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.label}
                    type="button"
                    disabled={!isLoggedIn}
                    onClick={() => go(cmd.q)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-3 py-2.5 text-left transition",
                      isLoggedIn
                        ? "hover:border-[var(--border-strong)] hover:bg-[var(--purple-bg)]"
                        : "cursor-not-allowed opacity-50",
                    )}
                  >
                    <span className="hud-section-icon">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-[var(--text)]">{cmd.label}</span>
                      <span className="block truncate text-[11.5px] text-[var(--muted)]">{cmd.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Panel>

          <Note>
            Automatyzacje e-mail (np. dzienny przegląd newsów) wykonuje scheduler backendu :8787 —
            ustawisz je w zakładce Automatyzacje. Web nie przechowuje haseł do skrzynki.
          </Note>
        </div>
      </div>
    </div>
  );
}
