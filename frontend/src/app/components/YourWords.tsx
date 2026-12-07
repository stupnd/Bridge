/**
 * Expand vocab: add signs that aren't in the team's vocabulary. Each gets a name, a
 * meaning and the wearer's notes; recording a couple of takes (the taught-signs recorder) is
 * what lets Live and Translate recognize it.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { Plus, Trash2 } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, Card, GloveGate } from "./common";
import TeachSigns from "./TeachSigns";
import { LABEL_MAX, toLabel, useCustomWords } from "../lib/customWords";
import { WORDS } from "../lib/aslWords";
import { loadTakes, REST, saveTakes, TAKES_PER_SIGN, type Take } from "../lib/personalSigns";

const field =
  "mt-1.5 block w-full rounded-[var(--radius-control)] border border-hairline bg-surface px-3 py-2.5 text-base text-ink placeholder:text-ink-faint focus-visible:border-ink focus-visible:outline-none";

export default function YourWords() {
  const { connected, calibration } = useSensor();
  const { words, add, remove } = useCustomWords();
  const [takes, setTakesState] = useState<Take[]>(loadTakes);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Learn's search links here with ?add=NAME for a sign Bridge doesn't know yet.
  const [params, setParams] = useSearchParams();
  const [name, setName] = useState(() => params.get("add") ?? "");
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (params.get("add")) {
      nameInput.current?.focus();
      setParams({}, { replace: true });
    }
  }, []);
  const [english, setEnglish] = useState("");
  const [how, setHow] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  function setTakes(next: Take[]) {
    setTakesState(next);
    setSaveError(saveTakes(next));
  }

  const count = (label: string) => takes.filter((t) => t.label === label).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    const label = toLabel(name);
    if (!label) return setError("Give the sign a name.");
    if (label === REST) return setError("REST is reserved for a still hand.");
    if (WORDS.some((w) => w.label === label)) return setError(`${label} is already in Words.`);
    if (words.some((w) => w.label === label)) return setError(`You've already added ${label}.`);
    add({ label, english: english.trim() || label.toLowerCase(), how: how.trim() });
    setName("");
    setEnglish("");
    setHow("");
    setError(null);
  }

  function del(label: string) {
    if (confirm !== label) return setConfirm(label);
    remove(label);
    setTakes(takes.filter((t) => t.label !== label));
    setConfirm(null);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card title="Add a word" description="Any sign you use that the glove doesn't know yet.">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <label className="block text-sm font-semibold text-ink" htmlFor="cw-name">
              Sign name
              <input
                id="cw-name"
                ref={nameInput}
                className={`${field} uppercase placeholder:normal-case`}
                value={name}
                maxLength={LABEL_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. WATER"
                autoComplete="off"
              />
            </label>
            <label className="block text-sm font-semibold text-ink" htmlFor="cw-english">
              What it means <span className="font-normal text-ink-muted">(optional)</span>
              <input id="cw-english" className={field} value={english} onChange={(e) => setEnglish(e.target.value)} placeholder="e.g. Water" />
            </label>
            <label className="block text-sm font-semibold text-ink" htmlFor="cw-how">
              How you sign it <span className="font-normal text-ink-muted">(optional)</span>
              <textarea
                id="cw-how"
                className={`${field} min-h-[5.5rem] resize-y`}
                value={how}
                onChange={(e) => setHow(e.target.value)}
                placeholder="e.g. W handshape, tap the index finger on the chin twice"
              />
            </label>
            {error && (
              <p className="rounded-[var(--radius-control)] bg-danger-wash px-3 py-2 text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <Button type="submit">
              <Plus className="h-4 w-4" aria-hidden /> Add word
            </Button>
          </form>
        </Card>

        <Card title={`Your signs (${words.length})`}>
          {words.length === 0 ? (
            <p className="text-sm text-ink-muted">Nothing added yet. Words you add show up here, with how many takes you've recorded.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {words.map((w) => {
                const n = count(w.label);
                const ready = n >= TAKES_PER_SIGN;
                return (
                  <li key={w.label} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-bold leading-tight text-ink">{w.label}</p>
                      <p className="text-sm text-ink-muted">“{w.english}”</p>
                      {w.how && <p className="mt-1 text-sm text-ink">{w.how}</p>}
                      <p className={`mt-1 text-xs font-semibold ${ready ? "text-ok" : "text-warn"}`}>
                        {ready ? "Recorded: Live and Translate can read it" : `${n} of ${TAKES_PER_SIGN} takes recorded`}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => del(w.label)}
                      onBlur={() => setConfirm((c) => (c === w.label ? null : c))}
                      aria-label={confirm === w.label ? `Confirm delete ${w.label}` : `Delete ${w.label}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                      {confirm === w.label ? "Delete word and takes?" : ""}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {words.length > 0 && (
        <div className="space-y-3">
          <GloveGate what="record your words">
            <TeachSigns
              signs={[...words.map((w) => w.label), ...WORDS.map((w) => w.label), REST]}
              takes={takes}
              onChange={setTakes}
              onBusy={() => {}}
              disabled={!connected || !calibration}
            />
          </GloveGate>
          {saveError && (
            <p className="rounded-[var(--radius-control)] bg-danger-wash px-3 py-2 text-sm text-danger" role="alert">
              {saveError}
            </p>
          )}
          <p className="text-sm text-ink-muted">
            Record {TAKES_PER_SIGN} takes of each of your words, plus Rest (your hand still). While you have taught words, Live
            reads only the words you've taught, so also record the everyday words you want to use with them; they're in the
            same list.
          </p>
        </div>
      )}
    </div>
  );
}
