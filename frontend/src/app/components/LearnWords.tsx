/**
 * Learn → Words: the words the glove's word model knows. Browse how each is signed, then
 * practice it with the glove; the same word model as Translate and the Pi checks it.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, MoveRight, RotateCcw } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, Card, GloveGate } from "./common";
import HandDiagram from "./HandDiagram";
import { WORDS, WORD_GROUPS, getWord, type AslWord } from "../lib/aslWords";
import { modelInfo, REST, STABLE_RUNS, useGloveModel } from "../lib/gloveModel";
import { isLearned, letterProgress, recordPractice, useLearnProgress } from "../lib/learnProgress";
import { FINGER_NAMES } from "../lib/asl";

/** Fingers further than this (0–1) from the word's typical bend are outlined. */
const FINGER_TOLERANCE = 0.3;

export function useWordsLearned() {
  const progress = useLearnProgress();
  return WORDS.filter((w) => isLearned(letterProgress(progress, w.label))).length;
}

export function WordsTab({ onPractice }: { onPractice: (label: string) => void }) {
  const progress = useLearnProgress();
  return (
    <div className="space-y-9">
      {WORD_GROUPS.map((group) => (
        <section key={group} aria-label={group}>
          <h2 className="mb-3 font-display text-heading font-bold text-ink">{group}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WORDS.filter((w) => w.group === group).map((w) => (
              <WordCard key={w.label} word={w} learned={isLearned(letterProgress(progress, w.label))} onPractice={onPractice} />
            ))}
          </div>
        </section>
      ))}
      <p className="text-sm text-ink-muted">
        Diagrams show the typical finger bends in the team's recordings of each word, which is what the model learned.
        Signs are described one-handed, made with the glove hand.
      </p>
    </div>
  );
}

function WordCard({ word, learned, onPractice }: { word: AslWord; learned: boolean; onPractice: (l: string) => void }) {
  return (
    <article className="flex flex-col rounded-[var(--radius-card)] border border-hairline bg-surface p-4">
      <div className="flex gap-3">
        <HandDiagram bends={word.bends} className="w-16 shrink-0" label={`Handshape for ${word.label}`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-lg font-bold leading-tight text-ink">{word.label}</h3>
            {learned && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ok-wash text-ok" aria-label="Practiced">
                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted">“{word.english}”</p>
          <p className="mt-1.5 text-sm text-ink">{word.shape}</p>
        </div>
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="w-14 shrink-0 text-ink-muted">Where</dt>
          <dd className="text-ink">{word.where}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-14 shrink-0 text-ink-muted">Move</dt>
          <dd className="text-ink">{word.move ?? "Hold still"}</dd>
        </div>
      </dl>
      <div className="mt-auto pt-4">
        <Button variant="secondary" size="sm" onClick={() => onPractice(word.label)}>
          Practice <MoveRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </article>
  );
}

export function WordPractice({ label, onLabel }: { label: string; onLabel: (l: string) => void }) {
  const word = getWord(label) ?? WORDS[0];
  const { bends, connected, calibration } = useSensor();
  const progress = useLearnProgress();
  const [result, setResult] = useState<{ label: string; at: number } | null>(null);
  const info = modelInfo("words");
  const bar = info.labelMinProbability[word.label] ?? info.minProbability;

  useEffect(() => setResult(null), [word.label]);

  const onSign = useCallback(
    (sign: string) => {
      setResult({ label: sign, at: Date.now() });
      if (sign === word.label) recordPractice(word.label);
    },
    [word.label],
  );
  const model = useGloveModel(connected && !!calibration, "words", onSign);
  const run = model.status === "running" ? model.run : null;
  const prob = run?.top.find((g) => g.label === word.label)?.prob ?? 0;
  const guess = run?.top[0];
  const agreeing = run && run.accepted === word.label ? run.agreeing : 0;
  const got = result?.label === word.label;
  const live = connected && !!calibration;
  const off = live ? word.bends.map((b, i) => Math.abs((bends[i] ?? 0) - b) > FINGER_TOLERANCE) : undefined;
  const index = WORDS.findIndex((w) => w.label === word.label);
  const next = WORDS[(index + 1) % WORDS.length];

  const status = !run
    ? model.status === "error"
      ? "The word model didn't load."
      : "Getting ready…"
    : run.phase === "rest"
      ? `Rest your hand… ${Math.ceil(run.restLeft / 1000)}`
      : run.phase === "ready"
        ? "Ready. Sign it now."
        : guess && guess.label !== REST && guess.label !== word.label && guess.prob >= 0.3
          ? `Looks more like ${guess.label}`
          : prob >= bar
            ? "That's it. Hold it…"
            : "Sign it and hold it about two seconds";

  return (
    <div className="space-y-6">
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Word to practice">
        {WORDS.map((w) => {
          const done = isLearned(letterProgress(progress, w.label));
          const on = w.label === word.label;
          return (
            <button
              key={w.label}
              role="tab"
              aria-selected={on}
              onClick={() => onLabel(w.label)}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors duration-150 ${
                on ? "border-ink bg-ink text-ground" : "border-hairline bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {done && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
              {w.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-5">
            <HandDiagram bends={word.bends} className="w-28 shrink-0 sm:w-32" label={`Handshape for ${word.label}`} />
            <div className="min-w-0">
              <h2 className="break-words font-display text-[2.25rem] font-extrabold leading-none text-ink">{word.label}</h2>
              <p className="mt-2 text-ink-muted">“{word.english}”</p>
            </div>
          </div>
          <ol className="mt-6 space-y-3">
            {[
              ["Shape", word.shape],
              ["Where", word.where],
              ["Move", word.move ?? "Hold still"],
            ].map(([k, v], i) => (
              <li key={k} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-wash text-sm font-bold text-ink">{i + 1}</span>
                <span className="pt-0.5 text-ink">
                  <span className="font-semibold">{k}: </span>
                  {v}
                </span>
              </li>
            ))}
          </ol>
          {word.tip && (
            <p className="mt-5 rounded-[var(--radius-control)] bg-wash px-3 py-2 text-sm text-ink">
              <span className="font-semibold">Tip: </span>
              {word.tip}
            </p>
          )}
          <p className="mt-4 text-xs text-ink-muted">Learned from {word.takes} recorded takes.</p>
        </Card>

        <Card title="Try it with the glove">
          <GloveGate what="practice words">
            <div className="flex items-center gap-5">
              <HandDiagram bends={bends} highlight={off} className="w-24 shrink-0" label="Your hand now" />
              <div className="min-w-0 flex-1" aria-live="polite">
                <p className="text-sm text-ink-muted">Your hand now</p>
                <p className="mt-1 font-semibold text-ink">{status}</p>
                {off?.some(Boolean) && !got && (
                  <p className="mt-1 text-sm text-ink-muted">
                    Outlined: {FINGER_NAMES.filter((_, i) => off[i]).join(", ").toLowerCase()} differ from the usual shape.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold text-ink">How sure the model is it's {word.label}</span>
                <span className="tabular text-ink-muted">{Math.round(prob * 100)}%</span>
              </div>
              <div className="relative mt-2 h-3 rounded-full bg-wash">
                <div
                  className={`h-full rounded-full transition-[width] duration-200 ${prob >= bar ? "bg-ok" : "bg-ink-muted"}`}
                  style={{ width: `${Math.min(100, prob * 100)}%` }}
                />
                <span className="absolute -top-1 h-5 w-0.5 rounded bg-ink" style={{ left: `${bar * 100}%` }} aria-hidden />
              </div>
              <p className="mt-1.5 text-xs text-ink-muted">
                Needs {Math.round(bar * 100)}% (the line), {STABLE_RUNS} times in a row ({agreeing} of {STABLE_RUNS} now).
              </p>
            </div>

            {result && (
              <div
                className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] px-4 py-3 ${
                  got ? "bg-ok-wash text-ok" : "bg-warn-wash text-warn"
                }`}
                role="status"
              >
                <span className="font-semibold">{got ? `Got it: ${word.label}` : `Read as ${result.label}. Try again.`}</span>
                {got ? (
                  <Button size="sm" onClick={() => onLabel(next.label)}>
                    Next: {next.label} <MoveRight className="h-4 w-4" aria-hidden />
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setResult(null)}>
                    <RotateCcw className="h-4 w-4" aria-hidden /> Clear
                  </Button>
                )}
              </div>
            )}
          </GloveGate>
        </Card>
      </div>
    </div>
  );
}
