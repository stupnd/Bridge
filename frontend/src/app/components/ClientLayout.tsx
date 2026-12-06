/**
 * The client view's frame: the wordmark and the glove's connection, nothing else.
 * The admin pages are at /admin (or press Alt+Shift+A); there's no link to them here.
 */
import ThemeToggle from "./ThemeToggle";
import { useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { Bluetooth } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, StatusDot } from "./common";
import Wordmark from "./Wordmark";

function Connection() {
  const { connected, status, connect } = useSensor();
  if (connected) {
    return (
      <span className="flex h-9 items-center gap-2 rounded-full border border-hairline bg-surface px-3.5 text-sm" role="status">
        <StatusDot tone="ok" />
        <span className="font-semibold text-ink">Glove connected</span>
      </span>
    );
  }
  const reconnecting = status === "Reconnecting...";
  const busy = reconnecting || status === "Scanning..." || status === "Connecting...";
  return (
    <Button size="sm" onClick={connect} disabled={busy}>
      <Bluetooth className="h-4 w-4" aria-hidden />
      {reconnecting ? "Reconnecting…" : busy ? "Connecting…" : "Connect glove"}
    </Button>
  );
}

export default function ClientLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyA") navigate("/admin");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <div className="flex min-h-screen flex-col bg-ground">
      <header className="border-b border-hairline bg-ground/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Bridge, home page">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Connection />
          </div>
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}
