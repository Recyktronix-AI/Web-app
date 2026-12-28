import { useEffect, useState, type ComponentType } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Bot,
  CircleUserRound,
  Cloud,
  CloudOff,
  Database,
  Download,
  Home as HomeIcon,
  Layers,
  ListChecks,
  Mail,
  Menu,
  MessageSquare,
  Mic,
  Palette,
  Pickaxe,
  Plug,
  Settings,
  Shield,
  UserRound,
  Workflow,
  X,
} from "lucide-react";
import { ShadowEmblem } from "@/components/ShadowEmblem";
import { ShadowOrb } from "@/components/shadow/visuals";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData, useNow } from "@/lib/hooks";
import { useApkInfo } from "@/lib/use-apk-info";
import { api } from "@/lib/shadow-api";
import { THEMES, type ThemeId } from "@/lib/shadow-domain";
import { makeTranslator, type TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/cn";

export interface NavItemDef {
  to: string;
  labelKey: TranslationKey;
  icon: ComponentType<{ className?: string }>;
  badgeKey?: "missions";
}

export const NAV_GROUPS: { labelKey: TranslationKey; items: NavItemDef[] }[] = [
  {
    labelKey: "group.core",
    items: [
      { to: "/", labelKey: "nav.start", icon: HomeIcon },
      { to: "/pillars", labelKey: "nav.pillars", icon: Layers },
      { to: "/agents", labelKey: "nav.agents", icon: Bot },
      { to: "/chat", labelKey: "nav.chat", icon: MessageSquare },
      { to: "/missions", labelKey: "nav.missions", icon: ListChecks, badgeKey: "missions" },
    ],
  },
  {
    labelKey: "group.modules",
    items: [
      { to: "/mining", labelKey: "nav.mining", icon: Pickaxe },
      { to: "/automations", labelKey: "nav.automations", icon: Workflow },
      { to: "/memory", labelKey: "nav.memory", icon: Database },
      { to: "/voice", labelKey: "nav.voice", icon: Mic },
      { to: "/vault", labelKey: "nav.vault", icon: Shield },
      { to: "/integrations", labelKey: "nav.integrations", icon: Plug },
      { to: "/email", labelKey: "nav.email", icon: Mail },
    ],
  },
  {
    labelKey: "group.account",
    items: [
      { to: "/profile", labelKey: "nav.profile", icon: UserRound },
      { to: "/settings", labelKey: "nav.settings", icon: Settings },
    ],
  },
];

const MOBILE_NAV: { to: string; label: string; icon: ComponentType<{ className?: string }>; exact?: boolean }[] = [
  { to: "/", label: "Start", icon: HomeIcon, exact: true },
  { to: "/pillars", label: "Filary", icon: Layers },
  { to: "/agents", label: "Persony", icon: Bot },
  { to: "/mining", label: "Mining", icon: Pickaxe },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function RootLayout() {
  const { user, isLoggedIn, theme, setTheme, language, logout } = useShadow();
  const apkInfo = useApkInfo();
  const t = makeTranslator(language);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const now = useNow(30000);

  // Sonda dostępności publicznego /api/health (odświeżana co minutę).
  const health = useAsyncData(() => api.health(), [Math.floor(Date.now() / 60000)]);
  const online = health.data?.ok === true;

  const pending = useAsyncData(
    (signal) => api.getDecisions("pending", signal),
    [isLoggedIn],
    isLoggedIn,
  );
  const pendingCount = isLoggedIn && Array.isArray(pending.data?.decisions) ? pending.data.decisions.length : 0;

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  const cycleTheme = () => {
    const idx = THEMES.findIndex((x) => x.id === theme);
    const next = THEMES[(idx + 1) % THEMES.length] as { id: ThemeId };
    setTheme(next.id);
  };

  const renderNav = () => (
    <nav className="flex flex-col gap-5" aria-label="Nawigacja główna">
      {NAV_GROUPS.map((group) => (
        <div key={group.labelKey}>
          <div className="section-label mb-2 px-3 text-[10px]">{t(group.labelKey)}</div>
          <div className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isExact = item.to === "/";
              const count = item.badgeKey === "missions" ? pendingCount : 0;
              return (
                <Link
                  key={item.to}
                  to={item.to as never}
                  activeOptions={{ exact: isExact }}
                  className="nav-item"
                  activeProps={{ className: "nav-item active" }}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span className="min-w-0 truncate">{t(item.labelKey)}</span>
                  {count > 0 ? <span className="nav-count">{count}</span> : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const themeLabel = THEMES.find((x) => x.id === theme)?.name ?? "Shadow";

  return (
    <div className="shell">
      <div className="app-bg" aria-hidden="true" />

      {/* ------------------------------------------------------------ topbar */}
      <header className="topbar">
        <button
          type="button"
          className="top-icon-btn lg:hidden"
          aria-label={t("shell.menu")}
          onClick={() => setDrawerOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="RECYKTRONIX SHADOW AI — Start">
          <span className="brand-r">R</span>
          <span className="hidden min-w-0 flex-col sm:flex">
            <span className="top-word">RECYKTRONIX</span>
          </span>
          <span className="top-divider hidden sm:block" aria-hidden="true" />
          <span className="flex min-w-0 flex-col">
            <span className="top-title">
              SHADOW <span className="ai">AI</span>
            </span>
            <span className="top-sub">{t("shell.commandCenter")}</span>
          </span>
        </Link>

        <div className="top-tagline ml-auto mr-2 hidden items-center gap-1.5 2xl:flex" aria-hidden="true">
          JEDEN SYSTEM <b>•</b> WIELE MODELI <b>•</b> WŁASNE AGENTY <b>•</b> WSPÓLNA PAMIĘĆ
        </div>

        <div className="ml-auto flex items-center gap-2 2xl:ml-0">
          <span
            className="hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[rgba(255,255,255,.03)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--text-2)] md:inline-flex xl:hidden 2xl:inline-flex"
            title={online ? t("shell.online") : t("shell.offline")}
          >
            <span className={cn("pulse-dot", !online && "off")} aria-hidden="true" />
            {online ? t("shell.online") : t("shell.offline")}
          </span>

          <Link
            to="/missions"
            className="top-icon-btn"
            title="Misje i zgody"
            aria-label="Misje i zgody"
          >
            <Bell className="h-[18px] w-[18px]" />
            {pendingCount > 0 ? <span className="dot">{pendingCount}</span> : null}
          </Link>

          <span
            className="top-icon-btn hidden sm:grid"
            title={online ? t("shell.online") : t("shell.offline")}
            aria-label={online ? t("shell.online") : t("shell.offline")}
          >
            {online ? <Cloud className="h-[18px] w-[18px]" /> : <CloudOff className="h-[18px] w-[18px]" />}
          </span>

          <span className="top-clock hidden md:flex" aria-hidden="true">
            <span className="date">
              {now.toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
            </span>
            <span className="time">
              {now.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </span>

          <button
            type="button"
            className="top-icon-btn"
            onClick={cycleTheme}
            title={`${t("shell.theme")}: ${themeLabel}`}
            aria-label={`${t("shell.theme")}: ${themeLabel}`}
          >
            <Palette className="h-[18px] w-[18px]" />
          </button>

          {isLoggedIn ? (
            <Link
              to="/profile"
              className="avatar-btn"
              title={user?.name || user?.email || "Profil"}
              aria-label="Profil operatora"
            >
              {initials(user?.name || user?.email || "S")}
            </Link>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm">
              {t("common.login")}
            </Link>
          )}
        </div>
      </header>

      <div className="shell-body">
        {/* ---------------------------------------------------------- sidebar */}
        <aside className="sidebar" aria-label="Panel boczny">
          <div className="sidebar-inner">
            {renderNav()}

            <a
              href="/api/apk/download"
              download="shadow.apk"
              className="nav-item mt-4"
              title="Pobierz aplikację mobilną SHADOW AI (APK, Android)"
              data-testid="download-apk"
            >
              <Download className="h-[18px] w-[18px]" />
              <span className="min-w-0 flex flex-col leading-tight">
                <span className="truncate">Pobierz aplikację</span>
                {apkInfo.label ? (
                  <span
                    className="truncate text-[10px] font-semibold uppercase tracking-[0.04em] text-[var(--primary-3)]"
                    data-testid="apk-info-sidebar"
                  >
                    {apkInfo.label}
                  </span>
                ) : null}
              </span>
            </a>

            <div className="sidebar-planet" aria-hidden="true">
              <ShadowOrb size={132} emblem />
            </div>

            <div className="sidebar-foot">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
                <ShadowEmblem className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-[11px] font-bold tracking-[0.08em] text-[var(--text)]">SHADOW AI</div>
                <div className="text-[10.5px] text-[var(--muted)]">Command Center · web</div>
              </div>
              {isLoggedIn ? (
                <>
                  <span className="avatar-btn h-9 w-9 text-[11px]">{initials(user?.name || user?.email || "S")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-[var(--text)]">
                      {user?.name || "Operator"}
                    </div>
                    <div className="truncate text-[11px] text-[var(--muted)]">{user?.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="rounded-lg p-1.5 text-[var(--muted)] transition hover:bg-white/5 hover:text-[var(--text)]"
                    title={t("common.logout")}
                    aria-label={t("common.logout")}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <Link to="/auth" className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-dashed border-[var(--border-strong)] text-[var(--muted)]">
                    <UserRound className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-semibold text-[var(--text-2)]">
                      {t("shell.guest")}
                    </span>
                    <span className="block text-[11px] text-[var(--primary-3)]">{t("common.login")} →</span>
                  </span>
                </Link>
              )}
            </div>
          </div>
        </aside>

        {/* ------------------------------------------------------------- main */}
        <main className="main">
          <div className="mx-auto w-full max-w-[1320px]">
            <Outlet />
          </div>
        </main>
      </div>

      {/* ------------------------------------------------------ mobile bottom */}
      <nav className="bottom-nav" aria-label="Nawigacja mobilna">
        {MOBILE_NAV.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(item.to + "/");
          return (
            <Link
              key={item.to}
              to={item.to as never}
              className={cn("bottom-nav-item", active && "active")}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <Link to="/voice" className="bottom-nav-item orb" aria-label="SHADOW AI — głos">
          <span className="bottom-orb">
            <ShadowEmblem className="h-8 w-8" />
          </span>
        </Link>

        {MOBILE_NAV.slice(2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.to || pathname.startsWith(item.to + "/");
          return (
            <Link
              key={item.to}
              to={item.to as never}
              className={cn("bottom-nav-item", active && "active")}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* ----------------------------------------------------------- drawer */}
      {drawerOpen ? (
        <>
          <div
            className="drawer-backdrop lg:hidden"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="drawer lg:hidden" role="dialog" aria-modal="true" aria-label={t("shell.menu")}>
            <div className="mb-5 flex items-center justify-between gap-2 px-2">
              <div className="flex items-center gap-2">
                <span className="brand-r h-8 w-8 rounded-lg text-[19px]">R</span>
                <span className="top-title text-[17px]">
                  SHADOW <span className="ai">AI</span>
                </span>
              </div>
              <button
                type="button"
                className="top-icon-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label={t("shell.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav()}
            <div className="mt-6">
              <Link
                to={isLoggedIn ? "/profile" : "/auth"}
                className="btn btn-outline w-full"
                onClick={() => setDrawerOpen(false)}
              >
                <CircleUserRound className="h-4 w-4" />
                {isLoggedIn ? user?.name || user?.email : t("common.login")}
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
