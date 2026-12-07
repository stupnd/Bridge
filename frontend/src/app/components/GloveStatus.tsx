/** Header control: connect the glove(s) from any page, and see at a glance if they're working. */
import { Bluetooth } from "lucide-react";
import { Link } from "react-router";
import { useSensor } from "../context/SensorContext";
import { Button, StatusDot } from "./common";
import { handName } from "../lib/hands";
import { useAdminMode } from "../lib/adminMode";

export default function GloveStatus() {
  const { hands, gloves, connectHand, setup } = useSensor();
  const admin = useAdminMode();
  const two = setup.mode === "two";

  // Connect one glove per click (the browser needs a click for each picker), dominant first.
  const missing = hands.find((h) => !gloves[h].connected);
  if (missing) {
    const { status } = gloves[missing];
    const reconnecting = status === "Reconnecting...";
    const busy = reconnecting || status === "Scanning..." || status === "Connecting...";
    const what = two ? `${handName(missing)} glove` : "glove";
    return (
      <Button size="sm" onClick={() => connectHand(missing)} disabled={busy}>
        <Bluetooth className="h-4 w-4" aria-hidden />
        {reconnecting ? "Reconnecting…" : busy ? "Connecting…" : `Connect ${what}`}
      </Button>
    );
  }

  const fingerOff = hands.some((h) => gloves[h].deadFingers.length > 0);
  const notCalibrated = hands.some((h) => !gloves[h].calibration);
  const imuOff = hands.some((h) => !gloves[h].imuLive);
  const tone = fingerOff || notCalibrated || imuOff ? "warn" : "ok";
  const detail = fingerOff ? "Finger sensor off" : notCalibrated ? "Not calibrated" : imuOff ? "Motion sensor off" : "Ready";
  // Glove settings live on the admin Glove page; everyone else calibrates on Live or Account.
  return (
    <Link
      to={admin ? "/app/glove" : "/app/profile#glove"}
      className="flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface px-3 text-xs transition-colors duration-150 hover:border-ink"
      title="Glove settings"
    >
      <StatusDot tone={tone} />
      <span className="font-semibold text-ink">{two ? "Gloves" : "Glove"}</span>
      <span className="text-ink-muted">{detail}</span>
    </Link>
  );
}
