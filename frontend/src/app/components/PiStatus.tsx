/** Header control on the Display page: the Raspberry Pi's link, in place of the glove's. */
import { Radio } from "lucide-react";
import { usePi } from "../context/PiContext";
import { Button, StatusDot } from "./common";

export default function PiStatus() {
  const { connected, connect, status } = usePi();
  if (connected) {
    return (
      <span className="flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface px-3 text-xs">
        <StatusDot tone="ok" />
        <span className="font-semibold text-ink">Pi</span>
        <span className="text-ink-muted">Connected</span>
      </span>
    );
  }
  const busy = ["Scanning...", "Connecting...", "Reconnecting..."].includes(status);
  return (
    <Button size="sm" onClick={connect} disabled={busy}>
      <Radio className="h-4 w-4" aria-hidden />
      {status === "Reconnecting..." ? "Reconnecting…" : busy ? "Connecting…" : "Connect to Pi"}
    </Button>
  );
}
