import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import { Home as HomeIcon, SearchX } from "lucide-react";
import { Home } from "@/components/shadow/Home";
import { RootLayout } from "@/routes/__root";
import { AuthPage } from "@/routes/AuthPage";
import { AgentsPage } from "@/routes/AgentsPage";
import { AutomationsPage } from "@/routes/AutomationsPage";
import { ChatPage, type ChatSearch } from "@/routes/ChatPage";
import { EmailPage } from "@/routes/EmailPage";
import { IntegrationsPage } from "@/routes/IntegrationsPage";
import { MemoryPage } from "@/routes/MemoryPage";
import { MiningPage } from "@/routes/MiningPage";
import { MissionsPage } from "@/routes/MissionsPage";
import { PillarDetailPage } from "@/routes/PillarDetailPage";
import { PillarsPage } from "@/routes/PillarsPage";
import { ProfilePage } from "@/routes/ProfilePage";
import { SettingsPage } from "@/routes/SettingsPage";
import { VaultPage } from "@/routes/VaultPage";
import { VoicePage } from "@/routes/VoicePage";

function NotFoundPage() {
  return (
    <div className="hero relative mx-auto max-w-2xl overflow-hidden p-8 text-center">
      <div className="relative z-10 flex flex-col items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-2xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
          <SearchX className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="font-display text-[24px] font-extrabold tracking-wide text-[var(--text)]">
          Nie znaleziono ekranu
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-[var(--text-2)]">
          Ten adres nie odpowiada żadnemu widokowi Command Center. Wróć na start albo skorzystaj z menu.
        </p>
        <Link to="/" className="btn btn-primary mt-2">
          <HomeIcon className="h-4 w-4" />
          Wróć do startu
        </Link>
      </div>
    </div>
  );
}

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Home,
});

const pillarsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/pillars",
  component: PillarsPage,
});

const pillarDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/pillars/$pillarId",
  component: function PillarDetailRoute() {
    const { pillarId } = useParams({ from: "/pillars/$pillarId" });
    return <PillarDetailPage pillarId={pillarId} />;
  },
});

const agentsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/agents",
  component: AgentsPage,
});

const chatRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/chat",
  validateSearch: (search: Record<string, unknown>): ChatSearch => ({
    q: typeof search.q === "string" && search.q.length ? search.q.slice(0, 1500) : undefined,
    mode: typeof search.mode === "string" && search.mode.length ? search.mode : undefined,
  }),
  component: function ChatRoute() {
    const search = useSearch({ from: "/chat" });
    return <ChatPage search={search} />;
  },
});

const missionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/missions",
  component: MissionsPage,
});

const miningRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/mining",
  component: MiningPage,
});

const automationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/automations",
  component: AutomationsPage,
});

const memoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/memory",
  component: MemoryPage,
});

const voiceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/voice",
  component: VoicePage,
});

const vaultRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/vault",
  component: VaultPage,
});

const emailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/email",
  component: EmailPage,
});

const integrationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/integrations",
  component: IntegrationsPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  component: SettingsPage,
});

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profile",
  component: ProfilePage,
});

const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth",
  component: AuthPage,
});

const routeTree = rootRoute.addChildren([
  homeRoute,
  pillarsRoute,
  pillarDetailRoute,
  agentsRoute,
  chatRoute,
  missionsRoute,
  miningRoute,
  automationsRoute,
  memoryRoute,
  voiceRoute,
  vaultRoute,
  emailRoute,
  integrationsRoute,
  settingsRoute,
  profileRoute,
  authRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  scrollRestoration: true,
  defaultNotFoundComponent: NotFoundPage,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
