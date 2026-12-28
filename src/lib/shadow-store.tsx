import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  api,
  getApiToken,
  setApiToken,
  setUnauthorizedHandler,
  type AuthUser,
  type SessionResponse,
} from "@/lib/shadow-api";
import type { LanguageCode, ThemeId } from "@/lib/shadow-domain";

const USER_KEY = "recy_shadow_user_v1";
const PREFS_KEY = "recy_shadow_prefs_v1";

interface LocalPrefs {
  theme: ThemeId;
  language: LanguageCode;
  reducedMotion: boolean;
  incognito: boolean;
}

const DEFAULT_PREFS: LocalPrefs = {
  theme: "shadow-original",
  language: "pl",
  reducedMotion: false,
  incognito: false,
};

const THEMES: readonly ThemeId[] = ["shadow-original", "eco-green", "cyber-amber"];
const LANGS: readonly LanguageCode[] = ["pl", "en", "de", "nl", "ru"];

function loadPrefs(): LocalPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw) as Partial<LocalPrefs>;
    return {
      theme: p.theme && THEMES.includes(p.theme) ? p.theme : DEFAULT_PREFS.theme,
      language: p.language && LANGS.includes(p.language) ? p.language : DEFAULT_PREFS.language,
      reducedMotion: Boolean(p.reducedMotion),
      incognito: Boolean(p.incognito),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function loadUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw) as AuthUser;
    return u && typeof u.email === "string" ? u : null;
  } catch {
    return null;
  }
}

function saveUser(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

const THEME_COLORS: Record<ThemeId, string> = {
  "shadow-original": "#05081a",
  "eco-green": "#06100c",
  "cyber-amber": "#0d0905",
};

interface ShadowContextValue {
  hydrated: boolean;
  authLoading: boolean;
  user: AuthUser | null;
  isLoggedIn: boolean;
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  incognito: boolean;
  setIncognito: (value: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  verifyRegister: (email: string, code: string) => Promise<void>;
  resendCode: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const ShadowContext = createContext<ShadowContextValue | null>(null);

export function ShadowProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<LocalPrefs>(() => loadPrefs());
  const [hydrated, setHydrated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  const { theme, language, reducedMotion, incognito } = prefs;

  const patchPrefs = useCallback((patch: Partial<LocalPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const clearSession = useCallback((notify?: string) => {
    setApiToken(null);
    saveUser(null);
    setUser(null);
    if (notify) toast.error(notify);
  }, []);

  // Nasłuch 401 z klienta API
  useEffect(() => {
    setUnauthorizedHandler(() => clearSession("Sesja wygasła — zaloguj się ponownie."));
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Atrybuty <html> (motyw, reduced motion, kolor paska przeglądarki)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-reduced-motion", reducedMotion ? "true" : "false");
    root.lang = "pl";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
  }, [theme, reducedMotion]);

  // Odtworzenie sesji przy starcie
  useEffect(() => {
    let active = true;
    const token = getApiToken();
    const stored = loadUser();

    if (!token) {
      setAuthLoading(false);
      setHydrated(true);
      return;
    }
    setUser(stored);
    setAuthLoading(true);

    (async () => {
      try {
        const res = await api.getProfile();
        const profile = res.profile ?? {};
        if (!active) return;
        setUser((prev) => {
          const base: AuthUser = prev ?? {
            user_id: Number(profile.uid ?? 0) || 0,
            name: String(profile.name ?? ""),
            email: String(profile.email ?? ""),
          };
          const merged: AuthUser = {
            ...base,
            name: String(profile.name ?? base.name ?? ""),
            email: String(profile.email ?? base.email ?? ""),
          };
          saveUser(merged);
          return merged;
        });
        try {
          const s = await api.getSettings();
          const inc = s.settings?.incognito;
          if (typeof inc === "boolean" && active) patchPrefs({ incognito: inc });
        } catch {
          /* ustawienia opcjonalne */
        }
      } catch (err) {
        if (!active) return;
        const status = (err as { status?: number }).status;
        if (status === 401) {
          clearSession();
        }
        // błędy sieciowe: zostawiamy sesję, użytkownik może ponowić
      } finally {
        if (active) {
          setAuthLoading(false);
          setHydrated(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [clearSession, patchPrefs]);

  const syncSetting = useCallback((patch: Record<string, unknown>) => {
    if (!getApiToken()) return;
    void api.saveSettings(patch).catch(() => {
      /* zapis preferencji do backendu jest opcjonalny */
    });
  }, []);

  const setTheme = useCallback(
    (next: ThemeId) => {
      if (!THEMES.includes(next)) return;
      patchPrefs({ theme: next });
      syncSetting({ theme: next.toUpperCase() });
    },
    [patchPrefs, syncSetting],
  );

  const setLanguage = useCallback(
    (next: LanguageCode) => {
      if (!LANGS.includes(next)) return;
      patchPrefs({ language: next });
    },
    [patchPrefs],
  );

  const setReducedMotion = useCallback(
    (value: boolean) => {
      patchPrefs({ reducedMotion: value });
    },
    [patchPrefs],
  );

  const setIncognito = useCallback(
    (value: boolean) => {
      patchPrefs({ incognito: value });
      syncSetting({ incognito: value });
    },
    [patchPrefs, syncSetting],
  );

  const applySession = useCallback((res: SessionResponse) => {
    if (!res?.token) throw new Error("Serwer nie zwrócił tokenu sesji.");
    const next: AuthUser = {
      user_id: res.user_id,
      name: res.name || "",
      email: res.email || "",
      verified: res.verified,
      role: res.role,
      is_admin: res.is_admin,
      is_owner: res.is_owner,
    };
    setApiToken(res.token);
    saveUser(next);
    setUser(next);
    // pobierz incognito z backendu
    void api
      .getSettings()
      .then((s) => {
        const inc = s.settings?.incognito;
        if (typeof inc === "boolean") patchPrefs({ incognito: inc });
      })
      .catch(() => {});
  }, [patchPrefs]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email.trim(), password);
      applySession(res);
      toast.success(`Zalogowano: ${res.name || res.email}`);
    },
    [applySession],
  );

  const register = useCallback(async (name: string, email: string, password: string) => {
    await api.register(name.trim(), email.trim(), password);
  }, []);

  const verifyRegister = useCallback(
    async (email: string, code: string) => {
      const res = await api.verifyRegister(email.trim(), code.trim());
      applySession(res);
      toast.success("Konto potwierdzone i utworzone.");
    },
    [applySession],
  );

  const resendCode = useCallback(async (email: string) => {
    await api.resendCode(email.trim());
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    await api.forgotPassword(email.trim());
  }, []);

  const resetPassword = useCallback(
    async (email: string, code: string, newPassword: string) => {
      const res = await api.resetPassword(email.trim(), code.trim(), newPassword);
      applySession(res);
      toast.success("Hasło zmienione — jesteś zalogowany.");
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    clearSession();
    toast.success("Wylogowano.");
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    if (!getApiToken()) return;
    try {
      const res = await api.getProfile();
      const p = res.profile ?? {};
      setUser((prev) => {
        if (!prev) return prev;
        const merged = { ...prev, name: String(p.name ?? prev.name), email: String(p.email ?? prev.email) };
        saveUser(merged);
        return merged;
      });
    } catch {
      /* ignoruj */
    }
  }, []);

  const value = useMemo<ShadowContextValue>(
    () => ({
      hydrated,
      authLoading,
      user,
      isLoggedIn: Boolean(user && getApiToken()),
      theme,
      setTheme,
      language,
      setLanguage,
      reducedMotion,
      setReducedMotion,
      incognito,
      setIncognito,
      login,
      register,
      verifyRegister,
      resendCode,
      forgotPassword,
      resetPassword,
      logout,
      refreshUser,
    }),
    [
      hydrated,
      authLoading,
      user,
      theme,
      setTheme,
      language,
      setLanguage,
      reducedMotion,
      setReducedMotion,
      incognito,
      setIncognito,
      login,
      register,
      verifyRegister,
      resendCode,
      forgotPassword,
      resetPassword,
      logout,
      refreshUser,
    ],
  );

  return <ShadowContext.Provider value={value}>{children}</ShadowContext.Provider>;
}

export function useShadow(): ShadowContextValue {
  const ctx = useContext(ShadowContext);
  if (!ctx) throw new Error("useShadow must be used inside ShadowProvider");
  return ctx;
}
