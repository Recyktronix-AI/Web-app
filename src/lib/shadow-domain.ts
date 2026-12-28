/**
 * SHADOW — centralny model domeny (web).
 * Zgodny z aktualnym rejestrem backendu: shadow_core/personas_registry.py
 *   SHADOW CORE + 9 filarów + 25 person + 3 moduły techniczne.
 * To jedyne źródło nazw, filarów i person w warstwie UI.
 */

export type PillarId =
  | "AGORA"
  | "AREOPAG"
  | "ARCHEION"
  | "ARGOS"
  | "HADES"
  | "KENTRON"
  | "HESTIA"
  | "MOUSEION"
  | "ETNA";

export type ThemeId = "shadow-original" | "eco-green" | "cyber-amber";
export type LanguageCode = "pl" | "en" | "de" | "nl" | "ru";

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
}

export const LANGUAGES: readonly LanguageOption[] = [
  { code: "pl", label: "Polski", nativeLabel: "Polski" },
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "de", label: "German", nativeLabel: "Deutsch" },
  { code: "nl", label: "Dutch", nativeLabel: "Nederlands" },
  { code: "ru", label: "Russian", nativeLabel: "Русский" },
] as const;

export const THEMES: readonly { id: ThemeId; name: string; description: string }[] = [
  { id: "shadow-original", name: "Shadow", description: "Grafit, neonowy fiolet i elektryczny błękit" },
  { id: "eco-green", name: "Eco Green", description: "Grafit, neonowa zieleń i limonka" },
  { id: "cyber-amber", name: "Cyber Amber", description: "Grafit, bursztyn i elektryczny błękit" },
] as const;

export type ModeDepth = "concise" | "standard" | "deep";

export interface PillarModeConfig {
  modeName: string;
  tempMin: number;
  tempMax: number;
  temperature: number;
  maxTokens: number;
  depth: ModeDepth;
  focus: string;
  restrictions: string;
}

export type TechModuleId = "hermes-lite-pii" | "echo-voice-guard" | "egida-shield";

export interface TechModuleDefinition {
  id: TechModuleId;
  name: string;
  label: string;
  description: string;
  ownerPillarId: PillarId;
  ownerNames: string[];
}

export const TECH_MODULES: readonly TechModuleDefinition[] = [
  {
    id: "hermes-lite-pii",
    name: "HERMESLITEPII",
    label: "Redakcja PII",
    description: "Redakcja danych wrażliwych (PESEL / IBAN / SECRET) zanim trafią dalej.",
    ownerPillarId: "ARCHEION",
    ownerNames: ["Hermes"],
  },
  {
    id: "echo-voice-guard",
    name: "ECHOVOICEGUARD",
    label: "Strażnik głosu",
    description: "Strażnik głosu w sejfie — chroni odcisk głosu i sesje sejfu.",
    ownerPillarId: "KENTRON",
    ownerNames: ["Echo"],
  },
  {
    id: "egida-shield",
    name: "EGIDASHIELD",
    label: "Kontrwywiad",
    description: "Kontrwywiad: Ortos (strażnik wejścia) + Apate (canary strikes, honeypot).",
    ownerPillarId: "ARGOS",
    ownerNames: ["Ortos", "Apate"],
  },
] as const;

export interface PersonaDefinition {
  id: string;
  name: string;
  pillarId: PillarId;
  role: string;
  tools: string[];
  module?: TechModuleId;
  keywords: string[];
}

export interface PillarDefinition {
  id: PillarId;
  name: string;
  domain: string;
  description: string;
  /** Krótki opis charakteru pracy filaru (dawniej "mode summary"). */
  character: string;
  defaultMode: PillarModeConfig;
  personas: PersonaDefinition[];
}

const persona = (
  id: string,
  name: string,
  pillarId: PillarId,
  role: string,
  tools: string[],
  keywords: string[],
  module?: TechModuleId,
): PersonaDefinition => ({ id, name, pillarId, role, tools, keywords, module });

export const PILLAR_ORDER: readonly PillarId[] = [
  "AGORA",
  "AREOPAG",
  "ARCHEION",
  "ARGOS",
  "HADES",
  "KENTRON",
  "HESTIA",
  "MOUSEION",
  "ETNA",
] as const;

export const PILLARS: Record<PillarId, PillarDefinition> = {
  AGORA: {
    id: "AGORA",
    name: "AGORA",
    domain: "Handel i Operacje",
    description: "Sprzedaż, marże, towar, sklep i marketing — oferty, wyceny, leady, logistyka i odpady.",
    character: "Fakty, liczby, marże i stan magazynu — bez spekulacji.",
    defaultMode: {
      modeName: "PRECYZJA",
      tempMin: 0.0,
      tempMax: 0.3,
      temperature: 0.15,
      maxTokens: 1600,
      depth: "standard",
      focus: "Fakty, liczby, marże i stan magazynu",
      restrictions: "Bez spekulacji i niezweryfikowanych wycen",
    },
    personas: [
      persona(
        "peitho",
        "Peitho",
        "AGORA",
        "Sprzedaż i marketing — oferty, sklep, kampanie, leady",
        ["sales_listing", "seo_opis", "retencja_skan", "ab_test_plan", "ecomail_status", "ecomail_kampanie", "sklep_status", "sklep_zamowienia", "sklep_oferty", "nadia_leads", "nadia_company"],
        ["sprzedaż", "marketing", "oferta", "sklep", "kampania", "lead", "seo", "listing", "e-mail", "email"],
      ),
      persona(
        "kerdos",
        "Kerdos",
        "AGORA",
        "Finanse i marże — zysk, wycena, rentowność, strategie",
        ["profit_calc", "income_plan_1000", "cenowanie_dynamiczne", "market_scan", "swot_analysis", "idea_validation", "business_model_test", "appraiser_analyze"],
        ["marża", "zysk", "wycena", "rentowność", "cena", "cennik", "strategia", "profit", "marza"],
      ),
      persona(
        "pragmata",
        "Pragmata",
        "AGORA",
        "Operacje i towar — boxy, logistyka, biuro, odpady",
        ["box_bulk_search", "box_landed_cost", "recykling_triage", "logistyka_status", "office_customers", "office_orders", "office_rfm", "operacje_tematy", "operacje_dodaj"],
        ["box", "boxy", "logistyka", "magazyn", "odpady", "recykling", "zamówienie", "biuro", "towar"],
      ),
    ],
  },
  AREOPAG: {
    id: "AREOPAG",
    name: "AREOPAG",
    domain: "Prawo i Formalności",
    description: "Umowy, urząd, dokumenty, finanse osobiste, subskrypcje i rachunki.",
    character: "Źródła prawa, granice ryzyka i ostrożność formalna.",
    defaultMode: {
      modeName: "OSTROŻNOŚĆ",
      tempMin: 0.0,
      tempMax: 0.2,
      temperature: 0.05,
      maxTokens: 2048,
      depth: "deep",
      focus: "Źródła prawa, ryzyko i formalności",
      restrictions: "Bez wymyślonych cytatów; przegląd człowieka przed pismem",
    },
    personas: [
      persona(
        "temida",
        "Temida",
        "AREOPAG",
        "Prawo i dokumenty — umowy, wzory, e-mail, weryfikacja",
        ["lex_acts", "dokument_sprawdz", "dokumenty_szablony", "email_czytaj", "email_status", "email_wyslij"],
        ["umowa", "prawo", "dokument", "wzór", "pismo", "e-mail", "email", "lex", "rodo", "gdpr"],
      ),
      persona(
        "nemezis",
        "Nemezis",
        "AREOPAG",
        "Finanse osobiste i urząd — subskrypcje, rachunki, poduszka",
        ["cytryn_alerts", "cytryn_subs", "cytryn_report", "financial_cushion"],
        ["subskrypcja", "rachunek", "urząd", "podatek", "pit", "poduszka", "cytryn", "opłata", "faktura"],
      ),
    ],
  },
  ARCHEION: {
    id: "ARCHEION",
    name: "ARCHEION",
    domain: "Pamięć i Wiedza",
    description: "Archiwum, pamięć długotrwała, ewolucja i nauka na błędach.",
    character: "Fakty z pamięci, wiedza i notatki — bez zmyślonych wpisów.",
    defaultMode: {
      modeName: "ARCHIWUM",
      tempMin: 0.0,
      tempMax: 0.3,
      temperature: 0.1,
      maxTokens: 2048,
      depth: "standard",
      focus: "Fakty z pamięci, wiedza i notatki",
      restrictions: "Nie zmyślaj wpisów pamięci ani źródeł",
    },
    personas: [
      persona(
        "hermes",
        "Hermes",
        "ARCHEION",
        "Archiwum i pamięć długoterminowa — fakty, wiedza, notatki",
        ["pamiec_szukaj", "wiedza_szukaj", "wiedza_zapisz", "shadow_note_add", "shadow_notes", "doswiadczenie_dodaj", "doswiadczenie", "doswiadczenie_usun", "styl_karta"],
        ["pamięć", "zapamiętaj", "notatka", "archiwum", "wiedza", "notatki", "wspomnienie", "historia"],
        "hermes-lite-pii",
      ),
      persona(
        "sokrates",
        "Sokrates",
        "ARCHEION",
        "Dialog i nauka — wyjaśnianie, korekcja, pytania prowadzące",
        ["wiedza_szukaj", "doswiadczenie", "doswiadczenie_dodaj", "shadow_note_add"],
        ["wyjaśnij", "dlaczego", "nauka", "zrozumieć", "dialog", "korekta", "pytanie", "wniosek"],
      ),
    ],
  },
  ARGOS: {
    id: "ARGOS",
    name: "ARGOS",
    domain: "Wywiad i Bezpieczeństwo",
    description: "OSINT, weryfikacja domen i nadawców, monitoring, kontrwywiad i ochrona wejścia.",
    character: "Weryfikacja, ryzyko i wskaźniki — fakty oddzielone od hipotez.",
    defaultMode: {
      modeName: "CZujNOŚĆ",
      tempMin: 0.0,
      tempMax: 0.2,
      temperature: 0.05,
      maxTokens: 2048,
      depth: "deep",
      focus: "Weryfikacja, ryzyko i wskaźniki OSINT",
      restrictions: "Rozdzielaj fakty od hipotez; nie oskarżaj bez dowodów",
    },
    personas: [
      persona("argos", "Argos", "ARGOS", "Wywiad / OSINT — weryfikacja domen i ryzyka", ["argos_inspect_domain", "argos_threat_brief", "argos_check_watchlist", "argos_check_brand_spoof"], ["osint", "wywiad", "domena", "ryzyko", "weryfikacja", "threat"]),
      persona("panoptes", "Panoptes", "ARGOS", "Monitoring — watchlisty, briefy zagrożeń", ["argos_threat_brief", "argos_check_watchlist"], ["monitoring", "watchlista", "watchlist", "brief", "zagrożenie", "alert"]),
      persona("sybilla", "Sybilla", "ARGOS", "Weryfikacja — domeny, nadawcy, risk_score", ["argos_inspect_domain"], ["sybilla", "nadawca", "risk_score", "podejrzany", "oszustwo", "phishing"]),
      persona("metis", "Metis", "ARGOS", "Kontrwywiad — podszywanie się pod markę", ["argos_check_brand_spoof", "argos_inspect_domain"], ["metis", "podszywanie", "marka", "spoof", "fałszywa strona", "imitacja"]),
      persona("ossa", "Ossa", "ARGOS", "Nasłuch — zmiany konkurencji, wczesne ostrzeganie", ["argos_check_watchlist", "argos_threat_brief"], ["ossa", "nasłuch", "konkurencja", "zmiany", "wczesne ostrzeganie"]),
      persona("ortos", "Ortos", "ARGOS", "Strażnik wejścia — prompt injection, jailbreak (EgidaShield)", [], ["ortos", "prompt injection", "jailbreak", "egida", "wejście", "iniekcja"], "egida-shield"),
      persona("apate", "Apate", "ARGOS", "Deception — canary strikes, honeypot (EgidaShield)", [], ["apate", "canary", "honeypot", "pułapka", "deception", "egida"], "egida-shield"),
    ],
  },
  HADES: {
    id: "HADES",
    name: "HADES",
    domain: "Kopanie i Krypto",
    description: "Mining, portfel, staking, nagrody i rynek — podgląd i analiza danych z SHADOW MINING.",
    character: "Dane miningowe, hashrate, koszty prądu i rynek — tylko z API.",
    defaultMode: {
      modeName: "ANALIZA",
      tempMin: 0.0,
      tempMax: 0.3,
      temperature: 0.1,
      maxTokens: 2048,
      depth: "standard",
      focus: "Dane miningowe, hashrate, koszty prądu, rynek",
      restrictions: "Brak porad finansowych; dane wyłącznie z API",
    },
    personas: [
      persona("pluton", "Pluton", "HADES", "Zyski i finanse — urobek, rentowność, koszty prądu", ["mining_status", "mining_coins", "mining_profit_calc", "mining_power_cost", "mining_coin_switch"], ["pluton", "zysk", "urobek", "prąd", "koszt", "rentowność", "profit"]),
      persona("charon", "Charon", "HADES", "Portfel i transakcje — salda, adresy", ["portfel_krypto", "mining_payouts_log"], ["charon", "portfel", "saldo", "adres", "transakcja", "wypłata", "wallet"]),
      persona("cerberus", "Cerberus", "HADES", "Bezpieczeństwo i monitoring — workery, status", ["mining_status", "mining_workers", "mining_temps_fans", "mining_worker_alerts", "mining_pool_auth_check"], ["cerberus", "worker", "workery", "temperatura", "wentylator", "offline", "alert"]),
      persona("morpheus", "Morpheus", "HADES", "Hashrate i workery — wydajność koparek", ["mining_workers", "mining_status", "mining_rigs_status", "mining_hashrate_history"], ["morpheus", "hashrate", "koparka", "kopanie", "wydajność", "mining", "th/s"]),
      persona("persefona", "Persefona", "HADES", "Staking i nagrody — APY, pozycje, wypłaty", ["mining_coins", "staking_nagrody", "mining_pool_rewards"], ["persefona", "staking", "apy", "nagrody", "pool", "stakowanie"]),
      persona("hekate", "Hekate", "HADES", "Rynek i research — ceny, analizy, weryfikacja", ["market_scan", "iris_research", "iris_badania", "weryfikacja"], ["hekate", "rynek", "kurs", "cena krypto", "analiza rynku", "research"]),
    ],
  },
  KENTRON: {
    id: "KENTRON",
    name: "KENTRON",
    domain: "Audyt i System",
    description: "Logi, status, zdarzenia, audyt spójności i ewolucja systemu.",
    character: "Deterministyczna inżynieria — operacje zmieniające stan wymagają zgody.",
    defaultMode: {
      modeName: "INŻYNIERIA",
      tempMin: 0.0,
      tempMax: 0.3,
      temperature: 0.15,
      maxTokens: 2400,
      depth: "deep",
      focus: "Logi, audyt, orkiestracja i spójność systemu",
      restrictions: "Operacje zmieniające stan wymagają zatwierdzenia",
    },
    personas: [
      persona(
        "echo",
        "Echo",
        "KENTRON",
        "Audyt logów i zdarzeń — status, incydenty, spójność",
        ["status_systemu", "logi", "eventy", "dziennik"],
        ["echo", "audyt", "logi", "status", "zdarzenia", "incydent", "system", "spójność"],
        "echo-voice-guard",
      ),
    ],
  },
  HESTIA: {
    id: "HESTIA",
    name: "HESTIA",
    domain: "Dom i Życie",
    description: "Smart home, kalendarz, podróże, zdrowie, usługi, nauka i codzienna organizacja.",
    character: "Planowanie z empatią — potwierdzaj przed zmianą stanu smart home.",
    defaultMode: {
      modeName: "EMPATIA",
      tempMin: 0.4,
      tempMax: 0.9,
      temperature: 0.7,
      maxTokens: 2048,
      depth: "standard",
      focus: "Planowanie dnia, dom, podróże, zdrowie",
      restrictions: "Potwierdzaj przed zmianą stanu smart home lub rezerwacją",
    },
    personas: [
      persona(
        "oikos",
        "Oikos",
        "HESTIA",
        "Dom i życie — smart home, kalendarz, podróże, zdrowie, usługi, nauka",
        ["sena_devices", "sena_control", "sena_scene", "sena_energy", "sena_security", "atlas_status", "atlas_plan", "atlas_nutrition", "lina_subjects", "lina_due_cards", "lina_progress", "marco_trips", "marco_doc_alerts", "marco_tips", "nina_zlecenia", "nina_estimate", "nina_report", "kalendarz", "kalendarz_dodaj", "kontakty", "kontakt_dodaj", "kontakt_usun", "zadania", "zadanie_dodaj", "zadanie_zrobione", "zadanie_usun", "tlumacz", "pogoda", "potrzebna_lokalizacja", "szukaj_w_okolicy", "spotkanie_przygotuj"],
        ["dom", "smart home", "kalendarz", "podróż", "zdrowie", "trening", "dieta", "usługa", "naprawa w domu", "pogoda", "zadanie", "pamięć domowa", "oikos"],
      ),
    ],
  },
  MOUSEION: {
    id: "MOUSEION",
    name: "MOUSEION",
    domain: "Wiedza i Media",
    description: "Badania, media, kreacja, kariera, notatki i planowanie dnia.",
    character: "Synteza i research — oddzielaj fakty od hipotez, weryfikuj źródła.",
    defaultMode: {
      modeName: "RESEARCH",
      tempMin: 0.3,
      tempMax: 0.7,
      temperature: 0.5,
      maxTokens: 3200,
      depth: "deep",
      focus: "Synteza, media, badania i nauka",
      restrictions: "Oddzielaj fakty od hipotez; źródła weryfikuj samodzielnie",
    },
    personas: [
      persona(
        "dedal",
        "Dedal",
        "MOUSEION",
        "Media i badania — obrazy, wideo, dźwięk, research, kariera",
        ["generuj_obraz", "generuj_dzwiek", "generuj_wideo", "iris_badania", "iris_research", "iris_ask", "badania", "weryfikacja", "interview_questions", "skill_roadmap", "cv_analyze", "job_offers_search"],
        ["research", "badanie", "badania", "raport", "obraz", "wideo", "dźwięk", "kariera", "cv", "rekrutacja", "dedal", "media"],
      ),
      persona(
        "luna",
        "Luna",
        "MOUSEION",
        "Sekretarka i nauka — organizacja dnia, notatki, planowanie, asystentka wiedzy",
        ["kalendarz", "kalendarz_dodaj", "kontakty", "kontakt_dodaj", "plan_dnia", "shadow_note_add", "shadow_notes"],
        ["plan dnia", "organizacja", "sekretarka", "nauka", "notatka", "planowanie", "luna"],
      ),
    ],
  },
  ETNA: {
    id: "ETNA",
    name: "ETNA",
    domain: "Warsztat i Serwis",
    description: "Naprawy, OBD, e-bike, firmware, diagnostyka i kowalstwo.",
    character: "Konkret warsztatowy — nie zgaduj parametrów technicznych.",
    defaultMode: {
      modeName: "WARSZTAT",
      tempMin: 0.1,
      tempMax: 0.4,
      temperature: 0.2,
      maxTokens: 2048,
      depth: "standard",
      focus: "Diagnostyka, naprawy, firmware i serwis",
      restrictions: "Nie zgaduj parametrów technicznych ani procedur bezpieczeństwa",
    },
    personas: [
      persona(
        "hefajstos",
        "Hefajstos",
        "ETNA",
        "Kowal i serwis — warsztat, OBD, e-bike, firmware, diagnostyka",
        ["status_systemu", "logi", "test_apk", "architekt_przeglad", "bezpieczenstwo_skan"],
        ["warsztat", "serwis", "naprawa", "obd", "e-bike", "rower", "firmware", "diagnostyka", "hefajstos", "kowal"],
      ),
    ],
  },
};

export const ALL_PERSONAS: PersonaDefinition[] = PILLAR_ORDER.flatMap(
  (id) => PILLARS[id].personas,
);

export const PERSONA_COUNT = ALL_PERSONAS.length; // 25
export const PILLAR_COUNT = PILLAR_ORDER.length; // 9
export const TECH_MODULE_COUNT = TECH_MODULES.length; // 3

export function isPillarId(value: string): value is PillarId {
  return (PILLAR_ORDER as readonly string[]).includes(value);
}

export function getPillar(id: string): PillarDefinition | undefined {
  const key = id.toUpperCase();
  return isPillarId(key) ? PILLARS[key] : undefined;
}

export function getTechModule(id: TechModuleId | undefined): TechModuleDefinition | undefined {
  return id ? TECH_MODULES.find((m) => m.id === id) : undefined;
}

export function findPersonaByIdOrName(value: string | null | undefined): PersonaDefinition | undefined {
  if (!value) return undefined;
  const needle = value.trim().toLowerCase();
  if (!needle) return undefined;
  return ALL_PERSONAS.find(
    (p) => p.id === needle || p.name.toLowerCase() === needle,
  );
}

export function personasOfPillar(pillarId: PillarId): PersonaDefinition[] {
  return PILLARS[pillarId].personas;
}

/** Filar → tryb rozumiany przez backend /api/chat (tylko filary mapowane w core). */
export const PILLAR_CHAT_MODES: Partial<Record<PillarId, string>> = {
  AGORA: "agora",
  AREOPAG: "areopag",
  MOUSEION: "mouseion",
  HESTIA: "hestia",
  KENTRON: "kentron",
  HADES: "hades",
  ARGOS: "argos",
};

/** Lokalna podpowiedź routingu (UI). Prawdziwy routing wykonuje backend. */
export function suggestPersonaForText(rawText: string): PersonaDefinition | undefined {
  const text = rawText.toLowerCase().trim();
  if (!text) return undefined;
  for (const p of ALL_PERSONAS) {
    if (new RegExp(`(^|[^a-ząćęłńóśźż])${p.name.toLowerCase()}([^a-ząćęłńóśźż]|$)`).test(text)) return p;
  }
  for (const p of ALL_PERSONAS) {
    for (const kw of p.keywords) {
      if (kw.length >= 4 && text.includes(kw)) return p;
    }
  }
  return undefined;
}

export function getDefaultPillarModes(): Record<PillarId, PillarModeConfig> {
  const out = {} as Record<PillarId, PillarModeConfig>;
  for (const id of PILLAR_ORDER) out[id] = { ...PILLARS[id].defaultMode };
  return out;
}

export function clampPillarTemperature(pillarId: PillarId, value: number): number {
  const { tempMin, tempMax } = PILLARS[pillarId].defaultMode;
  const clamped = Math.min(tempMax, Math.max(tempMin, value));
  return Math.round(clamped * 100) / 100;
}

export const PILLAR_ACCENTS: Record<PillarId, string> = {
  AGORA: "#ffb02e",
  AREOPAG: "#e879f9",
  ARCHEION: "#38bdf8",
  ARGOS: "#34d399",
  HADES: "#c084fc",
  KENTRON: "#818cf8",
  HESTIA: "#4ade80",
  MOUSEION: "#f472b6",
  ETNA: "#fb923c",
};

export const CORE_ACCENT = "#a855f7";
