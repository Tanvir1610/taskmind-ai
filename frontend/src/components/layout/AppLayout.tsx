import {
  LayoutDashboard,
  ListChecks,
  LogOut,
  MessageCircle,
  NotebookPen,
  Settings,
} from "lucide-react";
import { Suspense, useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Logo } from "@/components/Logo";
import { IconButton } from "@/components/ui/Button";
import { Loading } from "@/components/ui/feedback";
import { useAuth, useUser } from "@/context/auth";
import { ChatProvider } from "@/context/chat";

const PAGES = [
  { to: "/app", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/app/tasks", label: "Tasks", Icon: ListChecks },
  { to: "/app/notes", label: "Notes", Icon: NotebookPen },
  { to: "/app/assistant", label: "Assistant", Icon: MessageCircle },
  { to: "/app/settings", label: "Settings", Icon: Settings },
];

export function AppLayout() {
  const user = useUser();
  const { logOut } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <ChatProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-brand px-4 py-2 font-semibold text-on-brand focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-4 lg:flex">
          <Link to="/app" className="mb-6 rounded-lg px-2 py-1">
            <Logo />
          </Link>
          <nav aria-label="Main">
            <ul className="space-y-1">
              {PAGES.map(({ to, label, Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === "/app"}
                    className={({ isActive }) =>
                      `flex h-11 items-center gap-3 rounded-lg px-3 font-semibold transition-colors ${
                        isActive ? "bg-brand-soft text-brand" : "text-muted hover:bg-sunken hover:text-ink"
                      }`
                    }
                  >
                    <Icon size={20} aria-hidden />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-auto flex items-center gap-2 border-t border-line pt-4 pl-2">
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-muted">{user.email}</p>
            </div>
            <IconButton label="Log out" onClick={logOut}>
              <LogOut size={18} aria-hidden />
            </IconButton>
          </div>
        </aside>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-8 lg:pb-12"
        >
          {/* The key clears an error when the user moves to another page. */}
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<Loading />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          {PAGES.map(({ to, label, Icon }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={to === "/app"}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                    isActive ? "text-brand" : "text-muted"
                  }`
                }
              >
                <Icon size={21} aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </ChatProvider>
  );
}
