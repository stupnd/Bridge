import { useEffect, useRef, useState } from "react";
import { Outlet, NavLink, Link, useLocation } from "react-router";
import ThemeToggle from "./ThemeToggle";
import { MessageSquareText, BookOpen, User, Hand, ClipboardList, FlaskConical, MonitorPlay, Radio, History, BookPlus, Wrench, ChevronDown } from "lucide-react";
import GloveStatus from "./GloveStatus";
import PiStatus from "./PiStatus";
import Wordmark from "./Wordmark";
import { useAdminMode } from "../lib/adminMode";

const NAV_ITEMS = [
  { path: "/app", label: "Live", icon: Radio, end: true, admin: false },
  { path: "/app/learn", label: "Learn", icon: BookOpen, end: false, admin: false },
  { path: "/app/vocab", label: "Expand vocab", icon: BookPlus, end: false, admin: false },
  // Admin mode only.
  { path: "/app/translate", label: "Translate", icon: MessageSquareText, end: false, admin: true },
  { path: "/app/glove", label: "Glove", icon: Hand, end: false, admin: true },
  { path: "/app/display", label: "Display", icon: MonitorPlay, end: false, admin: true },
];

/** The team's data and debugging pages, grouped under one "Tools" menu. */
const TOOL_ITEMS = [
  { path: "/app/collect", label: "Collect", icon: ClipboardList, note: "Record signs for the dataset" },
  { path: "/app/lab", label: "Lab", icon: FlaskConical, note: "Test recognition without the glove" },
  { path: "/app/replay", label: "Replay", icon: History, note: "Play back recorded takes" },
];

/** The Tools menu: a button that opens a short list of the tool pages. */
function ToolsMenu({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const active = TOOL_ITEMS.some((t) => pathname.startsWith(t.path));

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={box} className={mobile ? "relative flex flex-1" : "relative"}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className={
          mobile
            ? `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 ${active || open ? "text-ink" : "text-ink-muted"}`
            : `flex items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-sm font-semibold transition-colors duration-150 ${
                active ? "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--hairline)]" : "text-ink-muted hover:text-ink"
              }`
        }
      >
        <Wrench className={mobile ? "h-5 w-5" : "h-4 w-4"} aria-hidden strokeWidth={mobile && active ? 2.4 : undefined} />
        {mobile ? <span className={`text-[11px] ${active ? "font-bold" : "font-medium"}`}>Tools</span> : "Tools"}
        {!mobile && <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />}
      </button>
      {open && (
        <div
          className={`absolute z-50 w-64 rounded-[var(--radius-card)] border border-hairline bg-surface p-1.5 shadow-lg ${
            mobile ? "bottom-full right-0 mb-2" : "right-0 top-full mt-2"
          }`}
        >
          {TOOL_ITEMS.map((t) => (
            <NavLink
              key={t.path}
              to={t.path}
              className={({ isActive }) =>
                `flex items-start gap-3 rounded-[var(--radius-control)] px-3 py-2.5 transition-colors duration-150 hover:bg-wash ${isActive ? "bg-wash" : ""}`
              }
            >
              <t.icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-ink">{t.label}</span>
                <span className="block text-xs text-ink-muted">{t.note}</span>
              </span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const admin = useAdminMode();
  const nav = NAV_ITEMS.filter((item) => admin || !item.admin);
  // Display mode talks to the Pi, not the glove, so the header shows the Pi's link.
  const display = pathname.startsWith("/app/display");
  // A new page starts at the top, not at the last page's scroll position.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="min-h-screen bg-ground">
      <header className="sticky top-0 z-40 border-b border-hairline bg-ground/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/app" aria-label="Bridge, Live page">
              <Wordmark />
            </Link>
            {admin && (
              <Link
                to="/app/profile"
                title="Admin mode is on. Turn it off in Account."
                className="rounded-full border border-hairline px-2 py-0.5 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Admin
              </Link>
            )}
          </div>

          <nav className="hidden gap-1 md:flex" aria-label="App">
            {nav.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] px-3 py-2 text-sm font-semibold transition-colors duration-150 ${
                    isActive ? "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--hairline)]" : "text-ink-muted hover:text-ink"
                  }`
                }
              >
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </NavLink>
            ))}
            {admin && <ToolsMenu />}
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            <NavLink
              to="/app/profile"
              aria-label="Account"
              title="Account"
              className={({ isActive }) =>
                `flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] transition-colors duration-150 hover:bg-wash hover:text-ink ${
                  isActive ? "bg-wash text-ink" : "text-ink-muted"
                }`
              }
            >
              <User className="h-5 w-5" aria-hidden />
            </NavLink>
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
        {nav.map((item) => (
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
        {admin && <ToolsMenu mobile />}
      </nav>
    </div>
  );
}
