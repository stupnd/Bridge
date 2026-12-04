/**
 * "Teach your signs": record a couple of takes of each sign with the glove on, so
 * Translate recognizes this wearer's hand in this fitting (see lib/personalSigns.ts).
 */
import { useRef, useState } from "react";
import { Check, Circle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, Card } from "./common";
import { captureFrames } from "../lib/captureFrames";
import { zeroFingers, listFingers } from "../lib/collectData";
import { isMovingSign, REST, TAKE_MS, TAKES_PER_SIGN, toTakeFrames, type Take } from "../lib/personalSigns";

const COUNTDOWN_S = 3;
const LABEL_MAX = 40;

type Phase = { label: string; step: "countdown"; n: number } | { label: string; step: "recording"; progress: number };

const signName = (label: string) => (label === REST ? "Rest" : label);

export default function TeachSigns({ signs, takes, onChange, onBusy, disabled }: {
  /** Signs offered for teaching, in order. */
  signs: string[];
  takes: Take[];
  onChange: (takes: Take[]) => void;
  onBusy: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const { subscribe } = useSensor();
  const [phase, setPhase] = useState<Phase | null>(null);
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const takesRef = useRef(takes);
  takesRef.current = takes;

  const count = (label: string) => takes.filter((t) => t.label === label).length;
  // Signs taught but not in the list (added by hand) still show up.
  const all = [...signs, ...[...new Set(takes.map((t) => t.label))].filter((l) => !signs.includes(l))];
  const nextMissing = all.find((l) => count(l) < TAKES_PER_SIGN);
  const taught = all.filter((l) => l !== REST && count(l) > 0).length;
  const busy = phase !== null;

  async function record(label: string) {
    if (busy || disabled) return;
    setMessage(null);
    onBusy(true);
    try {
      for (let n = COUNTDOWN_S; n > 0; n--) {
        setPhase({ label, step: "countdown", n });
        await new Promise((r) => setTimeout(r, 1000));
      }
      const moving = isMovingSign(label);
      setPhase({ label, step: "recording", progress: 0 });
      const { frames } = await captureFrames(subscribe, moving ? TAKE_MS.moving : TAKE_MS.static, (progress) =>
        setPhase({ label, step: "recording", progress })
      );
      if (frames.length < 20) {
        setMessage({ ok: false, text: "Hardly any glove data arrived during that take. Check the glove is connected, then try again." });
        return;
      }
      const dead = zeroFingers(frames.map((f) => f.fingers));
      if (dead.length) {
        setMessage({ ok: false, text: `${listFingers(dead)} read 0 during that take (a loose sensor), so it wasn't kept. Check the wiring and record it again.` });
        return;
      }
      const take: Take = { id: crypto.randomUUID(), label, moving, recordedAt: new Date().toISOString(), frames: toTakeFrames(frames) };
      onChange([...takesRef.current, take]);
      setMessage({ ok: true, text: `Saved ${signName(label)} (take ${count(label) + 1}).` });
    } finally {
      setPhase(null);
      onBusy(false);
    }
  }

  function forget(label: string) {
    onChange(takesRef.current.filter((t) => t.label !== label));
  }

  function addCustom() {
    const label = custom.trim().toUpperCase().slice(0, LABEL_MAX);
    if (!label) return;
    setCustom("");
    void record(label);
  }

  return (
    <Card
      title="Teach your signs"
      description={`Record ${TAKES_PER_SIGN} takes of each sign with the glove on. Readings change every time the glove is put on, so teach again after refitting it. Get into the shape before the count ends; for J, Z and words, start the motion when recording starts.`}
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-hairline pb-4">
        <Button onClick={() => nextMissing && record(nextMissing)} disabled={busy || disabled || !nextMissing}>
          <Circle className="h-3.5 w-3.5 fill-current" aria-hidden />
          {nextMissing ? `Record next: ${signName(nextMissing)}` : "Every sign has its takes"}
        </Button>
        <p className="text-sm text-ink-muted">
          <span className="tabular font-semibold text-ink">{taught}</span> sign{taught === 1 ? "" : "s"} taught.
          {count(REST) === 0 && " Teach Rest too, so a relaxed hand between signs isn't read as a sign."}
        </p>
        {takes.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            disabled={busy}
            onClick={() => window.confirm("Forget every taught sign for this glove?") && onChange([])}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Forget all
          </Button>
        )}
      </div>

      {phase && (
        <div className="mt-4 rounded-[var(--radius-card)] bg-wash px-5 py-5 text-center" role="status" aria-live="polite">
          <p className="text-sm text-ink-muted">{phase.step === "countdown" ? "Get into position for" : "Sign now"}</p>
          <p className="mt-1 font-display text-[3rem] font-extrabold leading-none text-ink">{signName(phase.label)}</p>
          {phase.step === "countdown" ? (
            <p className="mt-2 font-display text-heading font-bold tabular text-ink-muted">{phase.n}</p>
          ) : (
            <div className="mx-auto mt-4 h-2 w-full max-w-xs overflow-hidden rounded-full bg-hairline">
              <div className="h-full origin-left rounded-full bg-ink" style={{ transform: `scaleX(${phase.progress})` }} />
            </div>
          )}
        </div>
      )}

      {message && !phase && (
        <p className={`mt-4 rounded-[var(--radius-control)] px-3.5 py-2.5 text-sm font-semibold ${message.ok ? "bg-ok-wash text-ok" : "bg-danger-wash text-danger"}`}>
          {message.text}
        </p>
      )}

      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {all.map((label) => {
          const n = count(label);
          const done = n >= TAKES_PER_SIGN;
          return (
            <li key={label} className="flex items-center gap-2 rounded-[var(--radius-control)] border border-hairline px-3 py-2">
              <span className="min-w-0 flex-1 truncate font-display font-bold text-ink" title={label}>
                {signName(label)}
                {label === REST && <span className="ml-1.5 text-xs font-normal text-ink-muted">hand relaxed</span>}
              </span>
              <span className={`flex items-center gap-1 text-xs tabular ${done ? "text-ok" : "text-ink-muted"}`}>
                {done && <Check className="h-3.5 w-3.5" aria-hidden />}
                {n}/{TAKES_PER_SIGN}
              </span>
              <Button variant="secondary" size="sm" onClick={() => record(label)} disabled={busy || disabled} aria-label={`Record a take of ${signName(label)}`}>
                <Circle className="h-3 w-3" aria-hidden /> Record
              </Button>
              {n > 0 && (
                <Button variant="ghost" size="sm" onClick={() => forget(label)} disabled={busy} aria-label={`Forget ${signName(label)}`}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addCustom();
        }}
      >
        <input
          type="text"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Another sign, e.g. HELLO"
          maxLength={LABEL_MAX}
          className="h-10 min-w-0 flex-1 rounded-[var(--radius-control)] border border-[var(--control-border)] bg-surface px-3 text-sm uppercase text-ink placeholder:normal-case placeholder:text-ink-faint"
          disabled={busy || disabled}
          aria-label="New sign to teach"
        />
        <Button type="submit" variant="secondary" disabled={busy || disabled || !custom.trim()}>
          <Plus className="h-4 w-4" aria-hidden /> Record it
        </Button>
      </form>
    </Card>
  );
}
