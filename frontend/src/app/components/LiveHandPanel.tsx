/**
 * The live 3D hand with its controls: Body/Hand view, Reset position, and the motion and
 * location calibrations. Used wherever the app shows the live glove (client view, Glove,
 * Translate, Lab, Collect), so the motion sensor can be tested anywhere.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { MapPin, Move3d, RotateCcw } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, Segmented } from "./common";
import MotionCalibration from "./MotionCalibration";
import LocationCalibration from "./LocationCalibration";
import { loadMount, type Mount } from "../lib/handPose";
import { loadAnchors, LOCATIONS_CHANGED, saveAnchors } from "../lib/handLocation";
import type { Hand } from "../lib/hands";
import type { HandView, LiveHandHandle } from "./hand3d/LiveHand";

const LiveHand = lazy(() => import("./hand3d/LiveHand"));

const VIEWS: { value: HandView; label: string }[] = [
  { value: "body", label: "Body" },
  { value: "hand", label: "Hand" },
];
const VIEW_KEY = "bridge-live-view";

type Overlay = null | "motion" | "location";

export default function LiveHandPanel({ hand, className = "", children, compact = false }: {
  /** Which glove; the dominant hand's by default. */
  hand?: Hand;
  /** Sizing and placement of the panel (it fills its box). */
  className?: string;
  /** Extra things drawn over the hand (e.g. a connect prompt). */
  children?: ReactNode;
  /** Smaller buttons, for narrow cards. */
  compact?: boolean;
}) {
  const { gloves, setup } = useSensor();
  const drawn = hand ?? setup.dominant;
  const g = gloves[drawn];
  const ref = useRef<LiveHandHandle>(null);
  const [view, setViewState] = useState<HandView>(() => (localStorage.getItem(VIEW_KEY) === "hand" ? "hand" : "body"));
  const setView = (v: HandView) => {
    setViewState(v);
    localStorage.setItem(VIEW_KEY, v);
  };
  const [mount, setMount] = useState<Mount | null>(() => loadMount(drawn));
  const [located, setLocated] = useState(() => !!loadAnchors(drawn));
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [saved, setSaved] = useState("");

  useEffect(() => {
    setMount(loadMount(drawn));
    setLocated(!!loadAnchors(drawn));
    const sync = () => setLocated(!!loadAnchors(drawn));
    window.addEventListener(LOCATIONS_CHANGED, sync);
    return () => window.removeEventListener(LOCATIONS_CHANGED, sync);
  }, [drawn]);

  function flash(message: string) {
    setSaved(message);
    window.setTimeout(() => setSaved(""), 4000);
  }

  const live = g.connected && g.imuLive;
  const size = compact ? "sm" : "sm";

  return (
    <div className={`relative overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-[radial-gradient(ellipse_at_50%_40%,var(--surface)_0%,var(--wash)_100%)] ${className}`}>
      <Suspense fallback={null}>
        <LiveHand ref={ref} className="absolute inset-0" view={view} hand={drawn} mount={mount ?? undefined} />
      </Suspense>

      <div className="absolute top-3 right-3">
        <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
      </div>

      {saved && (
        <p className="absolute top-3 left-3 max-w-[60%] rounded-[var(--radius-control)] bg-ok-wash px-3 py-2 text-sm font-semibold text-ok" role="status">
          {saved}
        </p>
      )}

      {children}

      {overlay && (
        <div className="absolute inset-0 flex items-center justify-center bg-ground/40 p-4">
          {overlay === "motion" ? (
            <MotionCalibration
              onDone={(m) => {
                setMount(m);
                setOverlay(null);
                flash("Motion calibrated and saved for this glove.");
                // Still held up, palm to the screen (the last pose): that's "facing the screen".
                window.setTimeout(() => ref.current?.resetPosition(), 150);
              }}
              onCancel={() => setOverlay(null)}
            />
          ) : (
            <LocationCalibration
              hand={drawn}
              handRef={ref}
              onDone={() => {
                setOverlay(null);
                setLocated(true);
                flash("Hand locations saved. Switch to Body view to see them.");
                if (view !== "body") setView("body");
              }}
              onCancel={() => setOverlay(null)}
            />
          )}
        </div>
      )}

      {g.connected && !overlay && (
        <div className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-2">
          {!g.imuLive && <span className="rounded-[var(--radius-control)] bg-warn-wash px-2.5 py-1.5 text-xs font-semibold text-warn">Motion sensor off</span>}
          <Button variant="secondary" size={size} onClick={() => setOverlay("motion")} disabled={!live} title="Two poses: how the motion sensor sits on your glove">
            <Move3d className="h-4 w-4" aria-hidden />
            {compact ? "Motion" : mount ? "Recalibrate motion" : "Calibrate motion"}
          </Button>
          <Button
            variant="secondary"
            size={size}
            onClick={() => setOverlay("location")}
            disabled={!live}
            title="Five spots (front, mouth, forehead, chest, side): where your hand is"
          >
            <MapPin className="h-4 w-4" aria-hidden />
            {compact ? "Location" : located ? "Recalibrate location" : "Calibrate location"}
          </Button>
          {located && !compact && (
            <Button variant="ghost" size={size} onClick={() => saveAnchors(drawn, null)} title="Forget the location calibration">
              Forget location
            </Button>
          )}
          <Button variant="secondary" size={size} onClick={() => ref.current?.resetPosition()} disabled={!live} title="Hold your hand up, palm toward the screen, then press">
            <RotateCcw className="h-4 w-4" aria-hidden />
            {compact ? "Reset" : "Reset position"}
          </Button>
        </div>
      )}
    </div>
  );
}
