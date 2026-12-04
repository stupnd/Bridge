import { Outlet, NavLink, Link, useLocation } from "react-router";
import ThemeToggle from "./ThemeToggle";
import { MessageSquareText, BookOpen, User, Hand, ClipboardList, FlaskConical, MonitorPlay, Eye, History } from "lucide-react";
import GloveStatus from "./GloveStatus";
import PiStatus from "./PiStatus";
import Wordmark from "./Wordmark";

const NAV_ITEMS = [
  { path: "/admin", label: "Translate", icon: MessageSquareText, end: true },
  { path: "/admin/learn", label: "Learn", icon: BookOpen, end: false },
  { path: "/admin/glove", label: "Glove", icon: Hand, end: false },
  { path: "/admin/collect", label: "Collect", icon: ClipboardList, end: false },
  { path: "/admin/lab", label: "Lab", icon: FlaskConical, end: false },
  { path: "/admin/display", label: "Display", icon: MonitorPlay, end: false },
  { path: "/admin/replay", label: "Replay", icon: History, end: false },
  { path: "/admin/profile", label: "Account", icon: User, end: false },
];

export default function Layout() {
  // Display mode talks to the Pi, not the glove, so the header shows the Pi's link.
  const display = useLocation().pathname.startsWith("/admin/display");
  return (
    <div className="min-h-screen bg-ground">
      <header className="sticky top-0 z-40 border-b border-hairline bg-ground/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link to="/" aria-label="Bridge, home page">
              <Wordmark />
            </Link>
            <span className="rounded-full border border-hairline px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Admin
            </span>
            <Link
              to="/app"
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] px-2 py-1 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink xl:flex"
              title="Open the client view"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden />
              Client view
            </Link>
          </div>

          <nav className="hidden gap-1 md:flex" aria-label="App">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm font-semibold transition-colors duration-150 ${
                    isActive ? "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--hairline)]" : "text-ink-muted hover:text-ink"
                  }`
                }
              >
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            {display ? <PiStatus /> : <GloveStatus />}
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="App"
      >
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 transition-colors duration-150 ${
                isActive ? "text-ink" : "text-ink-muted"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className="h-5 w-5" aria-hidden strokeWidth={isActive ? 2.4 : 1.8} />
                <span className={`text-[11px] ${isActive ? "font-bold" : "font-medium"}`}>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
