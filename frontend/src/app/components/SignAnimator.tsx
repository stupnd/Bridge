/**
 * The sign animator: pose the virtual hand step by step (finger curls, where the hand is,
 * how it's turned), and it plays the steps back smoothly. For showing what a sign is meant to
 * look like (DRINK: tipping a bottle up to the mouth; EAT: fingertips tapping the lips),
 * next to what the glove recorded. Each sign's animation is saved in this browser.
 */
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Quaternion, Vector3 } from "three";
import { Pause, Play, Plus, RotateCcw, Trash2, Wand2 } from "lucide-react";
import { Button, Card } from "./common";
import { FINGERS } from "../lib/fingers";
import {
  blankKeyframe,
  hasDefaultScript,
  isScriptEdited,
  keyframeToPose,
  sampleScript,
  saveSignScript,
  scriptDuration,
  signScript,
  type Keyframe,
  type ScriptPose,
  type SignScript,
} from "../lib/signScripts";

/** A pause at the end before the animation starts over. */
const LOOP_HOLD_MS = 500;
const STEP_GAP_MS = 400;

function Slider({ label, value, min, max, step = 1, unit, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm text-ink">
      <span className="font-semibold">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--ink)]"
      />
      <span className="text-right tabular text-ink-muted">
        {Math.round(value)}
        {unit}
      </span>
    </label>
  );
}

export default function SignAnimator({ label, script, active, onActiveChange }: {
  label: string;
  /** The 3D hand follows this while the animator is on. */
  script: MutableRefObject<ScriptPose | null>;
  active: boolean;
  onActiveChange: (on: boolean) => void;
}) {
  const [anim, setAnim] = useState<SignScript | null>(() => signScript(label));
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [edited, setEdited] = useState(() => isScriptEdited(label));
  const pose = useRef<ScriptPose>({ bends: [], rotation: new Quaternion(), offset: new Vector3() });

  const frames = anim?.keyframes ?? [];
  const frame = frames[Math.min(selected, frames.length - 1)] ?? null;

  // What the hand shows: the selected step while editing, the whole animation while playing.
  useEffect(() => {
    if (!active || !anim || !frames.length) {
      script.current = null;
      return;
    }
    if (!playing) {
      script.current = keyframeToPose(label, frame ?? frames[0], pose.current);
      return;
    }
    const length = scriptDuration(anim) + LOOP_HOLD_MS;
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const f = sampleScript(anim, (performance.now() - start) % length);
      if (f) script.current = keyframeToPose(label, f, pose.current);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [active, playing, anim, frame, label, script]); // eslint-disable-line react-hooks/exhaustive-deps

  // Turning the animator off (or leaving) gives the hand back to the glove / recording.
  useEffect(() => () => {
    script.current = null;
  }, [script]);

  function commit(next: SignScript) {
    setAnim(next);
    saveSignScript(label, next);
    setEdited(true);
  }

  function updateFrame(patch: Partial<Keyframe>) {
    if (!anim || !frame) return;
    setPlaying(false);
    commit({ keyframes: anim.keyframes.map((f) => (f === frame ? { ...f, ...patch } : f)) });
  }

  function addStep() {
    const base = frame ?? blankKeyframe();
    const last = frames.length ? frames[frames.length - 1].t : -STEP_GAP_MS;
    const next = { ...base, bends: [...base.bends] as Keyframe["bends"], move: [...base.move] as Keyframe["move"], t: last + STEP_GAP_MS };
    commit({ keyframes: [...frames, next] });
    setSelected(frames.length);
    setPlaying(false);
    onActiveChange(true);
  }

  function deleteStep() {
    if (!anim || !frame) return;
    const rest = anim.keyframes.filter((f) => f !== frame);
    commit({ keyframes: rest });
    setSelected((i) => Math.max(0, Math.min(i, rest.length - 1)));
  }

  function resetToDefault() {
    saveSignScript(label, null);
    setAnim(signScript(label));
    setEdited(false);
    setSelected(0);
    setPlaying(false);
  }

  function start() {
    commit({ keyframes: [blankKeyframe(0)] });
    setSelected(0);
    onActiveChange(true);
  }

  const setBend = (i: number, v: number) => {
    if (!frame) return;
    const bends = [...frame.bends] as Keyframe["bends"];
    bends[i] = v / 100;
    updateFrame({ bends });
  };
  const setMove = (i: number, v: number) => {
    if (!frame) return;
    const move = [...frame.move] as Keyframe["move"];
    move[i] = v;
    updateFrame({ move });
  };

  return (
    <Card
      title={`Animate ${label}`}
      description="Pose the 3D hand step by step to show how this sign should look. It plays the steps smoothly, so you can compare it with the recordings. Saved in this browser."
    >
      {!anim || !frames.length ? (
        <Button onClick={start}>
          <Wand2 className="h-4 w-4" aria-hidden /> Start an animation
        </Button>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant={active ? "primary" : "secondary"} onClick={() => onActiveChange(!active)} aria-pressed={active}>
              <Wand2 className="h-4 w-4" aria-hidden /> {active ? "Showing animation" : "Show animation"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                onActiveChange(true);
                setPlaying((p) => !p);
              }}
              disabled={frames.length < 2}
            >
              {playing && active ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              {playing && active ? "Pause" : "Play"}
            </Button>
            {(edited || hasDefaultScript(label)) && (
              <Button variant="ghost" onClick={resetToDefault} disabled={!edited}>
                <RotateCcw className="h-4 w-4" aria-hidden /> {hasDefaultScript(label) ? "Back to default" : "Clear"}
              </Button>
            )}
          </div>

          {/* Steps */}
          <div className="mt-4 flex flex-wrap items-center gap-2" role="tablist" aria-label="Steps">
            {frames.map((f, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={i === selected}
                onClick={() => {
                  setSelected(i);
                  setPlaying(false);
                  onActiveChange(true);
                }}
                className={`rounded-[var(--radius-control)] border px-2.5 py-1.5 text-xs font-semibold tabular ${
                  i === selected ? "border-ink bg-ink text-surface" : "border-hairline bg-surface text-ink hover:bg-wash"
                }`}
              >
                {i + 1} · {(f.t / 1000).toFixed(2)} s
              </button>
            ))}
            <Button variant="ghost" size="sm" onClick={addStep}>
              <Plus className="h-4 w-4" aria-hidden /> Add step
            </Button>
          </div>

          {frame && (
            <div className="mt-5 grid gap-5">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                  Step {selected + 1} at
                  <input
                    type="number"
                    min={0}
                    step={0.05}
                    value={(frame.t / 1000).toFixed(2)}
                    onChange={(e) => updateFrame({ t: Math.max(0, Math.round(Number(e.target.value) * 1000)) })}
                    className="h-9 w-20 rounded-[var(--radius-control)] border border-hairline bg-surface px-2 text-sm tabular"
                  />
                  s
                </label>
                <Button variant="ghost" size="sm" onClick={deleteStep} disabled={frames.length < 2}>
                  <Trash2 className="h-4 w-4" aria-hidden /> Delete step
                </Button>
              </div>

              <fieldset className="grid gap-2">
                <legend className="mb-1 text-xs font-bold tracking-wide text-ink-muted uppercase">Fingers (bend)</legend>
                {FINGERS.map(({ key, name }, i) => (
                  <Slider key={key} label={name} value={frame.bends[i] * 100} min={0} max={100} unit="%" onChange={(v) => setBend(i, v)} />
                ))}
              </fieldset>

              <fieldset className="grid gap-2">
                <legend className="mb-1 text-xs font-bold tracking-wide text-ink-muted uppercase">Where the hand is</legend>
                <Slider label="Side" value={frame.move[0]} min={-25} max={25} unit=" cm" onChange={(v) => setMove(0, v)} />
                <Slider label="Up / down" value={frame.move[1]} min={-25} max={25} unit=" cm" onChange={(v) => setMove(1, v)} />
                <Slider label="Forward" value={frame.move[2]} min={-10} max={30} unit=" cm" onChange={(v) => setMove(2, v)} />
              </fieldset>

              <fieldset className="grid gap-2">
                <legend className="mb-1 text-xs font-bold tracking-wide text-ink-muted uppercase">How it's turned</legend>
                <Slider label="Tilt" value={frame.tilt} min={-90} max={90} unit="°" onChange={(v) => updateFrame({ tilt: v })} />
                <Slider label="Turn" value={frame.turn} min={-90} max={90} unit="°" onChange={(v) => updateFrame({ turn: v })} />
                <Slider label="Twist" value={frame.twist} min={-180} max={180} unit="°" onChange={(v) => updateFrame({ twist: v })} />
              </fieldset>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
