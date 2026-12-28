import { useState } from "react";
import { ExternalLink, Globe2, Mail, MessageCircle, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useShadow } from "@/lib/shadow-store";
import {
  COINS,
  EXCHANGES,
  MESSENGERS,
  explorerUrl,
  isValidEmail,
  messengerUrl,
  newId,
  updateUserPrefs,
  userStorageKey,
  useUserPrefs,
  type ExchangeId,
  type MessengerId,
} from "@/lib/user-prefs";
import { Badge, Btn, Note, Panel } from "@/components/shadow/shared";

/**
 * Ustawienia → Moje połączenia:
 * każdy użytkownik dodaje własne skrzynki e-mail (wiele, jedna aktywna),
 * własne portfele/adresy krypto do podglądu i wybiera giełdę do podglądu kursów.
 * Dane zapisują się per konto w tej przeglądarce (localStorage).
 */
export function UserConnectionsPanel() {
  const { user, isLoggedIn } = useShadow();
  const key = userStorageKey(user);
  const prefs = useUserPrefs(key);

  const [mailAddr, setMailAddr] = useState("");
  const [mailLabel, setMailLabel] = useState("");
  const [walletCoin, setWalletCoin] = useState<string>("BTC");
  const [walletAddr, setWalletAddr] = useState("");
  const [walletLabel, setWalletLabel] = useState("");
  const [msgKind, setMsgKind] = useState<MessengerId>("whatsapp");
  const [msgValue, setMsgValue] = useState("");
  const [msgLabel, setMsgLabel] = useState("");

  const addMailbox = () => {
    const address = mailAddr.trim().toLowerCase();
    if (!isValidEmail(address)) {
      toast.error("Podaj poprawny adres e-mail.");
      return;
    }
    if (prefs.mailboxes.some((m) => m.address === address)) {
      toast.info("Ta skrzynka jest już na liście.");
      return;
    }
    if (prefs.mailboxes.length >= 10) {
      toast.error("Limit 10 skrzynek.");
      return;
    }
    const box = { id: newId(), address, label: mailLabel.trim() || address };
    updateUserPrefs(key, (p) => ({
      ...p,
      mailboxes: [...p.mailboxes, box],
      activeMailboxId: p.activeMailboxId ?? box.id,
    }));
    setMailAddr("");
    setMailLabel("");
    toast.success("Skrzynka dodana.");
  };

  const addWallet = () => {
    const address = walletAddr.trim();
    if (address.length < 16) {
      toast.error("Adres portfela wygląda na za krótki.");
      return;
    }
    if (prefs.wallets.some((w) => w.address === address)) {
      toast.info("Ten adres jest już na liście.");
      return;
    }
    if (prefs.wallets.length >= 20) {
      toast.error("Limit 20 portfeli.");
      return;
    }
    const w = {
      id: newId(),
      coin: walletCoin === "INNE" ? "INNE" : walletCoin,
      address,
      label: walletLabel.trim() || walletCoin,
    };
    updateUserPrefs(key, (p) => ({ ...p, wallets: [...p.wallets, w] }));
    setWalletAddr("");
    setWalletLabel("");
    toast.success("Portfel dodany do podglądu.");
  };

  const addMessenger = () => {
    const value = msgValue.trim();
    if (value.length < 3) {
      toast.error("Podaj numer, nick lub link do konta.");
      return;
    }
    if (!messengerUrl(msgKind, value)) {
      toast.error("To nie wygląda na poprawny numer / nick / link.");
      return;
    }
    if (prefs.messengers.length >= 12) {
      toast.error("Limit 12 kont.");
      return;
    }
    updateUserPrefs(key, (p) => ({
      ...p,
      messengers: [
        ...p.messengers,
        { id: newId(), kind: msgKind, value, label: msgLabel.trim() || MESSENGERS.find((m) => m.id === msgKind)?.label || "" },
      ],
    }));
    setMsgValue("");
    setMsgLabel("");
    toast.success("Konto komunikatora dodane.");
  };

  return (
    <Panel className="panel-pad mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
            <Globe2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <div className="section-label">Moje połączenia</div>
            <h2 className="font-display text-[16px] font-bold tracking-[0.08em] text-[var(--text)]">
              Komunikatory, skrzynki e-mail, portfele i giełda
            </h2>
          </div>
        </div>
        <Badge tone="muted">per konto</Badge>
      </div>

      {!isLoggedIn ? (
        <Note tone="amber">
          Zaloguj się, aby dodać własne skrzynki e-mail, portfele i wybrać giełdę do podglądu kursów.
        </Note>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* ------------------------------------------------ SKRZYNKI E-MAIL */}
          <div className="panel-soft flex flex-col gap-2.5 p-3.5">
            <div className="flex items-center gap-2 font-display text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--text)]">
              <Mail className="h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
              Skrzynki e-mail
              <Badge tone="muted">{prefs.mailboxes.length}</Badge>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="field">
                <span className="field-label">Adres e-mail</span>
                <input
                  type="email"
                  className="input"
                  value={mailAddr}
                  onChange={(e) => setMailAddr(e.target.value)}
                  placeholder="np. jan@gmail.com"
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span className="field-label">Nazwa (opcjonalnie)</span>
                <input
                  type="text"
                  className="input"
                  value={mailLabel}
                  onChange={(e) => setMailLabel(e.target.value)}
                  placeholder="np. skrzynka firmowa"
                  autoComplete="off"
                />
              </label>
              <Btn variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={addMailbox}>
                Dodaj skrzynkę
              </Btn>
            </div>
            {prefs.mailboxes.length === 0 ? (
              <p className="text-[12px] text-[var(--muted)]">
                Brak skrzynek. Dodaj swoje adresy — wybierzesz aktywną na stronie E-MAIL.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {prefs.mailboxes.map((m) => {
                  const active = prefs.activeMailboxId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => updateUserPrefs(key, (p) => ({ ...p, activeMailboxId: m.id }))}
                        title="Ustaw jako aktywna skrzynka"
                      >
                        <span className="block truncate text-[12.5px] font-semibold text-[var(--text)]">
                          {m.address}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--muted)]">
                          {active ? "aktywna" : m.label || "—"}
                        </span>
                      </button>
                      {active ? <Badge tone="primary">aktywna</Badge> : null}
                      <button
                        type="button"
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--border)] text-[var(--muted)] transition hover:border-[var(--red,#f87171)] hover:text-[var(--red,#f87171)]"
                        title="Usuń skrzynkę"
                        aria-label={`Usuń skrzynkę ${m.address}`}
                        onClick={() =>
                          updateUserPrefs(key, (p) => {
                            const rest = p.mailboxes.filter((x) => x.id !== m.id);
                            return {
                              ...p,
                              mailboxes: rest,
                              activeMailboxId:
                                p.activeMailboxId === m.id ? rest[0]?.id ?? null : p.activeMailboxId,
                            };
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-[var(--muted)]">
              Połączenie odczytu i wysyłki skrzynki robi backend :8787 (OAuth). Ten ekran nie zbiera
              haseł ani tokenów.
            </p>
          </div>

          {/* ------------------------------------------------------- PORTFELE */}
          <div className="panel-soft flex flex-col gap-2.5 p-3.5">
            <div className="flex items-center gap-2 font-display text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--text)]">
              <Wallet className="h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
              Portfele do podglądu
              <Badge tone="muted">{prefs.wallets.length}</Badge>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="field">
                <span className="field-label">Moneta</span>
                <select
                  className="select"
                  value={walletCoin}
                  onChange={(e) => setWalletCoin(e.target.value)}
                >
                  {COINS.map((c) => (
                    <option key={c} value={c}>
                      {c === "INNE" ? "Inna moneta" : c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Adres portfela (publiczny)</span>
                <input
                  type="text"
                  className="input"
                  value={walletAddr}
                  onChange={(e) => setWalletAddr(e.target.value)}
                  placeholder="np. bc1q… / 0x…"
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <label className="field">
                <span className="field-label">Nazwa (opcjonalnie)</span>
                <input
                  type="text"
                  className="input"
                  value={walletLabel}
                  onChange={(e) => setWalletLabel(e.target.value)}
                  placeholder="np. portfel główny"
                  autoComplete="off"
                />
              </label>
              <Btn variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={addWallet}>
                Dodaj portfel
              </Btn>
            </div>
            {prefs.wallets.length === 0 ? (
              <p className="text-[12px] text-[var(--muted)]">
                Brak portfeli. Dodaj publiczne adresy — pojawią się w podglądzie „Mój portfel” na hubie.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {prefs.wallets.map((w) => {
                  const url = explorerUrl(w.coin, w.address);
                  return (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-[12.5px] font-semibold text-[var(--text)]">
                          {w.coin} · {w.label}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--muted)]">{w.address}</span>
                      </div>
                      {url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--border)] text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--primary-3)]"
                          title="Podgląd w eksploratorze"
                          aria-label={`Podgląd portfela ${w.coin} w eksploratorze`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : null}
                      <button
                        type="button"
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--border)] text-[var(--muted)] transition hover:border-[var(--red,#f87171)] hover:text-[var(--red,#f87171)]"
                        title="Usuń portfel"
                        aria-label={`Usuń portfel ${w.coin}`}
                        onClick={() => updateUserPrefs(key, (p) => ({ ...p, wallets: p.wallets.filter((x) => x.id !== w.id) }))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-[var(--muted)]">
              Tylko publiczne adresy. Salda portfeli podpiętych do konta SHADOW pokazuje backend
              (/api/apk/wallet).
            </p>
          </div>

          {/* ---------------------------------------------------------- GIEŁDA */}
          <div className="panel-soft flex flex-col gap-2.5 p-3.5">
            <div className="flex items-center gap-2 font-display text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--text)]">
              <Globe2 className="h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
              Giełda do podglądu kursów
            </div>
            <label className="field">
              <span className="field-label">Źródło kursów</span>
              <select
                className="select"
                value={prefs.exchange}
                onChange={(e) =>
                  updateUserPrefs(key, (p) => ({ ...p, exchange: e.target.value as ExchangeId }))
                }
                data-testid="exchange-select"
              >
                {EXCHANGES.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-[11.5px] leading-relaxed text-[var(--muted)]">
              {EXCHANGES.find((e) => e.id === prefs.exchange)?.note}. Wybrana giełda zasila podgląd
              „Kursy giełdowe” na hubie i panel „Monety” w SHADOW MINING. Jeśli wybrana giełda nie
              odpowiada, podgląd automatycznie użyje zapasowej.
            </p>
            <p className="text-[11px] leading-relaxed text-[var(--muted)]">
              Lista monet: BTC, ETH, SOL, BNB, XRP, DOGE, ADA, LTC. Dane publiczne, odświeżanie co 30 s.
            </p>
          </div>

          {/* ----------------------------------------------------- KOMUNIKATORY */}
          <div className="panel-soft order-first flex flex-col gap-2.5 p-3.5 lg:col-span-2" data-testid="messengers-block">
            <div className="flex items-center gap-2 font-display text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--text)]">
              <MessageCircle className="h-4 w-4 text-[var(--primary-3)]" aria-hidden="true" />
              Podpięte konta — WhatsApp, Telegram, Facebook, Instagram, X, TikTok i inne
              <Badge tone="muted">{prefs.messengers.length}</Badge>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-4">
              <label className="field">
                <span className="field-label">Komunikator</span>
                <select
                  className="select"
                  value={msgKind}
                  onChange={(e) => setMsgKind(e.target.value as MessengerId)}
                >
                  {MESSENGERS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field sm:col-span-2">
                <span className="field-label">
                  {MESSENGERS.find((m) => m.id === msgKind)?.hint || "Numer, nick lub link"}
                </span>
                <input
                  type="text"
                  className="input"
                  value={msgValue}
                  onChange={(e) => setMsgValue(e.target.value)}
                  placeholder={MESSENGERS.find((m) => m.id === msgKind)?.placeholder || ""}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <label className="field">
                <span className="field-label">Nazwa (opcjonalnie)</span>
                <input
                  type="text"
                  className="input"
                  value={msgLabel}
                  onChange={(e) => setMsgLabel(e.target.value)}
                  placeholder="np. kontakt z klientem"
                  autoComplete="off"
                />
              </label>
            </div>
            <div>
              <Btn variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={addMessenger}>
                Dodaj konto komunikatora
              </Btn>
            </div>
            {prefs.messengers.length === 0 ? (
              <p className="text-[12px] text-[var(--muted)]">
                Brak podpiętych kont. Wybierz platformę, wpisz numer, nick lub link (WhatsApp, Telegram,
                Signal, Facebook, Instagram, X, TikTok, YouTube, LinkedIn, Discord) — przycisk „Otwórz”
                uruchomi czat lub profil.
              </p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {prefs.messengers.map((m) => {
                  const url = messengerUrl(m.kind, m.value);
                  const kindLabel = MESSENGERS.find((x) => x.id === m.kind)?.label || m.kind;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[rgba(255,255,255,.025)] px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-[12.5px] font-semibold text-[var(--text)]">
                          {kindLabel} · {m.label}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--muted)]">{m.value}</span>
                      </div>
                      {url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 text-[11px] font-semibold text-[var(--primary-3)] hover:underline"
                        >
                          Otwórz ↗
                        </a>
                      ) : null}
                      <button
                        type="button"
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--border)] text-[var(--muted)] transition hover:border-[var(--red,#f87171)] hover:text-[var(--red,#f87171)]"
                        title="Usuń konto komunikatora"
                        aria-label={`Usuń konto ${m.kind}`}
                        onClick={() =>
                          updateUserPrefs(key, (p) => ({ ...p, messengers: p.messengers.filter((x) => x.id !== m.id) }))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-[var(--muted)]">
              To konta kontaktowe (numer / nick / link) zapisane na Twoim koncie w tej przeglądarce.
              Automatyczne wysyłanie i odbieranie wiadomości przez WhatsApp / Facebook / Instagram / X
              wymaga kluczy API po stronie serwera (tokeny tylko na backendzie); Telegram działa przez
              bota, gdy backend ma token.
            </p>
          </div>
        </div>
      )}
    </Panel>
  );
}
