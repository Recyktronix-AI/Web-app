import type { LanguageCode } from "../shadow-domain";

/**
 * Kompaktowy słownik UI (shell / nawigacja / akcje wspólne).
 * Koleność kolumn: pl, en, de, nl, ru.
 */
const ROWS = {
  "nav.start": ["Start", "Start", "Start", "Start", "Старт"],
  "nav.pillars": ["Filary", "Pillars", "Säulen", "Pijlers", "Столпы"],
  "nav.agents": ["Persony", "Personas", "Personas", "Persona's", "Персоны"],
  "nav.chat": ["Czat", "Chat", "Chat", "Chat", "Чат"],
  "nav.missions": ["Misje i zgody", "Missions & approvals", "Missionen & Freigaben", "Missies & goedkeuringen", "Миссии и согласования"],
  "nav.mining": ["SHADOW MINING", "SHADOW MINING", "SHADOW MINING", "SHADOW MINING", "SHADOW MINING"],
  "nav.automations": ["Automatyzacje", "Automations", "Automatisierungen", "Automatiseringen", "Автоматизации"],
  "nav.memory": ["Pamięć", "Memory", "Gedächtnis", "Geheugen", "Память"],
  "nav.voice": ["Rozmowa głosowa", "Voice", "Stimme", "Stem", "Голос"],
  "nav.vault": ["Sejf", "Vault", "Tresor", "Kluis", "Сейф"],
  "nav.integrations": ["Integracje", "Integrations", "Integrationen", "Integraties", "Интеграции"],
  "nav.email": ["E-mail", "E-mail", "E-Mail", "E-mail", "Почта"],
  "nav.profile": ["Profil", "Profile", "Profil", "Profiel", "Профиль"],
  "nav.settings": ["Ustawienia", "Settings", "Einstellungen", "Instellingen", "Настройки"],
  "group.core": ["PULPIT", "CORE", "KERN", "KERN", "ЯДРО"],
  "group.modules": ["MODUŁY", "MODULES", "MODULE", "MODULES", "МОДУЛИ"],
  "group.account": ["KONTO", "ACCOUNT", "KONTO", "ACCOUNT", "АККАУНТ"],
  "common.login": ["Zaloguj się", "Sign in", "Anmelden", "Inloggen", "Войти"],
  "common.register": ["Utwórz konto", "Create account", "Konto erstellen", "Account aanmaken", "Создать аккаунт"],
  "common.logout": ["Wyloguj", "Sign out", "Abmelden", "Uitloggen", "Выйти"],
  "common.save": ["Zapisz", "Save", "Speichern", "Opslaan", "Сохранить"],
  "common.cancel": ["Anuluj", "Cancel", "Abbrechen", "Annuleren", "Отмена"],
  "common.refresh": ["Odśwież", "Refresh", "Aktualisieren", "Vernieuwen", "Обновить"],
  "common.search": ["Szukaj", "Search", "Suchen", "Zoeken", "Поиск"],
  "common.all": ["Wszystkie", "All", "Alle", "Alle", "Все"],
  "common.loading": ["Ładowanie…", "Loading…", "Laden…", "Laden…", "Загрузка…"],
  "common.send": ["Wyślij", "Send", "Senden", "Verzenden", "Отправить"],
  "common.stop": ["Zatrzymaj", "Stop", "Stoppen", "Stoppen", "Остановить"],
  "common.retry": ["Ponów", "Retry", "Erneut versuchen", "Opnieuw", "Повторить"],
  "shell.commandCenter": ["OLIMP — PANEL STEROWANIA", "OLIMP — CONTROL PANEL", "OLIMP — STEUERPANEL", "OLIMP — BEDIENINGSPANEEL", "ОЛИМП — ПАНЕЛЬ УПРАВЛЕНИЯ"],
  "shell.guest": ["Gość — zaloguj się", "Guest — sign in", "Gast — anmelden", "Gast — inloggen", "Гость — войдите"],
  "shell.online": ["System aktywny", "System online", "System online", "Systeem online", "Система онлайн"],
  "shell.offline": ["Brak połączenia", "Offline", "Offline", "Offline", "Нет связи"],
  "shell.menu": ["Menu", "Menu", "Menü", "Menu", "Меню"],
  "shell.close": ["Zamknij", "Close", "Schließen", "Sluiten", "Закрыть"],
  "shell.theme": ["Motyw", "Theme", "Design", "Thema", "Тема"],
} as const;

export type TranslationKey = keyof typeof ROWS;

const COLUMN: Record<LanguageCode, number> = { pl: 0, en: 1, de: 2, nl: 3, ru: 4 };

export function translate(language: LanguageCode, key: TranslationKey): string {
  const row = ROWS[key];
  return row[COLUMN[language]] ?? row[1];
}

/** Skrót dla komponentów: const t = useT(); t("nav.chat") */
export function makeTranslator(language: LanguageCode) {
  return (key: TranslationKey) => translate(language, key);
}
