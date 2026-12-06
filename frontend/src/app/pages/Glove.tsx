import { Bluetooth } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, Card, Page, PageHeader, StatusDot } from "../components/common";
import { CalibrationPrompt, FIST, OPEN_HAND, useCalibration } from "../components/Calibration";
import FingerBars from "../components/FingerBars";
import LiveHandPanel from "../components/LiveHandPanel";
import HandDiagram from "../components/HandDiagram";
import { AXES, tiltFromAcc } from "../lib/imu";
import { DEFAULT_MOUNT, loadMount, mountRotation } from "../lib/handPose";
import { Vector3 } from "three";
import { handName, type Hand } from "../lib/hands";
import { listFingers } from "../lib/collectData";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * How the hand is held, in plain words, from which way gravity points through the glove's
 * mounting (the motion calibration, or the measured default).
 */
function handPositionLabel(acc: number[], hand: Hand): string {
  const up = new Vector3(acc[0], acc[1], acc[2]);
  if (up.length() < 1e-3) return "No reading";
  up.normalize();
  // Hand axes in sensor coordinates: Y along the fingers, Z out of the back of the hand.
  const q = mountRotation(loadMount(hand) ?? DEFAULT_MOUNT, hand);
  const fingers = new Vector3(0, 1, 0).applyQuaternion(q).dot(up);
  const back = new Vector3(0, 0, 1).applyQuaternion(q).dot(up);
  if (fingers > 0.6) return "Fingers up";
  if (fingers < -0.6) return "Fingers down";
  if (back > 0.6) return "Palm down";
  if (back < -0.6) return "Palm up";
  return "On its side";
}

export default function Glove() {
  const { hands, setup, gloves, disconnect, simulating, setSimulating } = useSensor();
  const realGlove = hands.some((h) => gloves[h].connected) && !simulating;
  const anyConnected = hands.some((h) => gloves[h].connected);
  const errors = hands.filter((h) => gloves[h].status.startsWith("Error"));

  return (
    <Page>
      <PageHeader
        title={setup.mode === "two" ? "Gloves" : "Glove"}
        description="Connect the left-hand glove, calibrate it, and check that every sensor is working."
        action={anyConnected && <Button variant="secondary" onClick={disconnect}>Disconnect{setup.mode === "two" ? " all" : ""}</Button>}
      />

      <div className="space-y-6">
        {hands.map((h) => (
          <GloveSection key={h} hand={h} />
        ))}

        {errors.map((h) => (
          <p key={h} className="rounded-[var(--radius-control)] bg-danger-wash px-4 py-3 text-sm text-danger" role="alert">
            {cap(handName(h))} glove: {gloves[h].status}
          </p>
        ))}
        <label className="flex min-h-11 w-fit items-center gap-2.5 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--ink)]"
            checked={simulating}
            disabled={realGlove}
            onChange={(e) => setSimulating(e.target.checked)}
          />
          Simulate glove
          <span className="font-normal text-ink-muted">
            {realGlove ? "(disconnect the real glove first)" : "for demos without the glove; stays on after a reload"}
          </span>
        </label>
        <p className="text-sm text-ink-muted">
          Bluetooth works in Chrome or Edge on a computer. If a glove doesn't show up, check it's
          powered and not connected to another tab. Each glove is flashed as left or right (GLOVE_SIDE in
          esp32.ino); the right glove won't connect as the left hand.
        </p>
      </div>
    </Page>
  );
}

/** Connect, live view, calibration and motion sensor for one hand's glove. */
function GloveSection({ hand }: { hand: Hand }) {
  const { setup, gloves, connectHand, disconnectHand, clearCalibrationFor } = useSensor();
  const g = gloves[hand];
  const calib = useCalibration(hand);
  const two = setup.mode === "two";
  const name = `${cap(handName(hand))} glove`;
  const busy = ["Scanning...", "Connecting...", "Reconnecting..."].includes(g.status);

  return (
    <section aria-label={name} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-heading text-ink">
          <StatusDot tone={g.connected ? "ok" : "off"} />
          {name}
          {hand === setup.dominant && two && <span className="text-sm font-normal text-ink-muted">dominant</span>}
        </h2>
        {g.connected ? (
          two && <Button variant="ghost" size="sm" onClick={() => disconnectHand(hand)}>Disconnect</Button>
        ) : (
          <Button size="sm" onClick={() => connectHand(hand)} disabled={busy}>
            <Bluetooth className="h-4 w-4" aria-hidden />
            {g.status === "Reconnecting..." ? "Reconnecting…" : busy ? "Connecting…" : `Connect ${handName(hand)} glove`}
          </Button>
        )}
      </div>

      <Card title="Live hand" description={g.connected ? "Bend a finger and watch its bar follow." : undefined}>
        {!g.connected ? (
          <p className="text-sm text-ink-muted">Connect the {handName(hand)} glove to see your hand move.</p>
        ) : (
          <>
            <div className="grid items-center gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-10">
              <LiveHandPanel hand={hand} className="h-[440px] md:h-[520px]" />
              <FingerBars bends={g.bends} />
            </div>
            {g.deadFingers.length > 0 && (
              <p className="mt-5 rounded-[var(--radius-control)] bg-danger-wash px-4 py-3 text-sm text-danger" role="alert">
                <span className="font-semibold">{listFingers(g.deadFingers)} read 0: sensor disconnected</span>. On this
                glove that happens while the finger is bent, so it's a cracked joint at the sensor's base or a cracked
                sensor. Bend that finger slowly while you check the joint; this warning clears the moment it reads again.
              </p>
            )}
            {!g.calibration && (
              <p className="mt-5 rounded-[var(--radius-control)] bg-warn-wash px-4 py-3 text-sm text-warn">
                These bars aren't accurate until you calibrate below.
              </p>
            )}
          </>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card
          className={calib.running ? "lg:col-span-2" : ""}
          title="Calibration"
          description="Records your open hand and your fist so bends read 0 to 100% for you. Redo it if you put the glove back on or readings drift."
          action={
            g.calibration && (
              <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ok">
                <StatusDot tone="ok" /> Calibrated
              </span>
            )
          }
        >
          {calib.running ? (
            <CalibrationPrompt step={calib.step} countdown={calib.countdown} />
          ) : (
            <>
              <ol className="mb-6 grid grid-cols-2 gap-3">
                {[
                  { bends: OPEN_HAND, name: "Open hand", note: "Fingers straight" },
                  { bends: FIST, name: "Fist", note: "Fingers folded" },
                ].map((p) => (
                  <li key={p.name} className="flex items-center gap-3 rounded-[var(--radius-control)] bg-ground px-3 py-3">
                    <HandDiagram bends={p.bends} className="w-12 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{p.name}</span>
                      <span className="block text-xs text-ink-muted">{p.note}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={calib.run} disabled={!g.connected}>
                  {g.calibration ? "Calibrate again" : "Start calibration"}
                </Button>
                {g.calibration && (
                  <Button variant="ghost" onClick={() => clearCalibrationFor(hand)}>
                    Clear calibration
                  </Button>
                )}
                {!g.connected && <p className="text-sm text-ink-muted">Connect the glove first.</p>}
              </div>
              {calib.error && (
                <p className="mt-3 rounded-[var(--radius-control)] bg-danger-wash px-4 py-3 text-sm text-danger" role="alert">
                  {calib.error}
                </p>
              )}
              <p className="mt-3 text-sm text-ink-muted">A 3 second count before each pose, then hold still. About 10 seconds in all.</p>
            </>
          )}
        </Card>

        <MotionSensorCard hand={hand} />
      </div>
    </section>
  );
}

function MotionSensorCard({ hand }: { hand: Hand }) {
  const { connected, imu, imuLive } = useSensor().gloves[hand];
  const { rollDeg, pitchDeg } = tiltFromAcc(imu.acc);
  const turning = Math.hypot(...imu.gyr);
  const rows: [string, number[], string, number][] = [
    ["Acceleration", imu.acc, "mg", 0],
    ["Rotation", imu.gyr, "°/s", 1],
    ["Magnetic field", imu.mag, "µT", 1],
  ];

  return (
    <Card
      title="Motion sensor"
      description="Tracks how your hand tilts and moves. The moving letters J and Z will need it."
      action={
        connected && (
          <span className={`flex shrink-0 items-center gap-1.5 text-sm font-semibold ${imuLive ? "text-ok" : "text-warn"}`}>
            <StatusDot tone={imuLive ? "ok" : "warn"} /> {imuLive ? "Working" : "Not responding"}
          </span>
        )
      }
    >
      {!connected ? (
        <p className="text-sm text-ink-muted">Connect the glove to check the motion sensor.</p>
      ) : !imuLive ? (
        <p className="rounded-[var(--radius-control)] bg-warn-wash px-4 py-3 text-sm text-warn">
          The glove is reconnecting to the motion sensor. If this doesn't clear within a few seconds,
          check its wires (SDA → A4, SCL → A5, power → 3.3V).
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:gap-3">
            <Stat label="Hand" value={handPositionLabel(imu.acc, hand)} />
            <Stat label="Movement" value={turning > 40 ? "Moving" : turning > 8 ? "Slight" : "Still"} />
            <Stat label="Tilt side to side" value={`${Math.round(rollDeg)}°`} />
            <Stat label="Tilt forward / back" value={`${Math.round(pitchDeg)}°`} />
          </dl>
          <details className="group mt-5 text-sm">
            <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-[var(--radius-control)] font-semibold text-ink-muted transition-colors duration-150 hover:text-ink">
              Raw readings
            </summary>
            <div className="mt-1 overflow-x-auto">
              <table className="w-full text-xs tabular">
                <caption className="sr-only">Raw motion sensor readings per axis</caption>
                <tbody>
                  {rows.map(([name, v, unit, digits]) => (
                    <tr key={name} className="border-t border-hairline">
                      <th scope="row" className="py-2 pr-2 text-left font-normal text-ink-muted">{name}</th>
                      {AXES.map((ax, i) => (
                        <td key={ax} className="py-2 text-right text-ink">
                          <span className="text-ink-muted">{ax} </span>
                          {v[i].toFixed(digits)}
                        </td>
                      ))}
                      <td className="py-2 pl-2 text-ink-muted">{unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-control)] bg-ground px-3 py-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 truncate font-display text-xl font-bold text-ink tabular">{value}</dd>
    </div>
  );
}
