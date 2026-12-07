/**
 * Live: the 3D hand, what it's signing, and the translation as sentences. The app's home page;
 * the technical pages (Translate, Glove, Tools) are in the same menu.
 */
import { Bluetooth, X } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { Button, Segmented } from "../components/common";
import SpeakToggle from "../components/SpeakToggle";
import { CalibrationPrompt, useCalibration } from "../components/Calibration";
import { useSignReader, type ReaderPhase } from "../lib/useSignReader";
import LiveHandPanel from "../components/LiveHandPanel";
import type { SignSet } from "../lib/gloveModel";


const SIGN_SETS: { value: SignSet; label: string }[] = [
  { value: "letters", label: "Letters" },
  { value: "words", label: "Words" },
];


const PHASE_TEXT: Record<ReaderPhase, string> = {
  loading: "Getting ready…",
  error: "Recognition isn't available right now.",
  warming: "Getting ready…",
  idle: "Make a sign",
  holding: "Hold it…",
  typed: "Got it",
  rest: "Rest your hand",
};

function Calibrate() {
  const calib = useCalibration();
  return (
    <section className="rounded-[var(--radius-card)] border border-hairline bg-surface p-6 sm:p-7">
      <h2 className="font-display text-heading font-bold text-ink">Fit the glove to your hand</h2>
      <p className="mt-2 text-ink-muted">
        Open your hand flat, then make a fist when asked. It takes about 10 seconds.
      </p>
      <div className="mt-5">
        {calib.running ? (
          <CalibrationPrompt step={calib.step} countdown={calib.countdown} />
        ) : (
          <Button onClick={() => void calib.run()}>Start</Button>
        )}
      </div>
      {calib.error && (
        <p className="mt-4 rounded-[var(--radius-control)] bg-danger-wash px-3.5 py-2.5 text-sm font-semibold text-danger" role="alert">
          A finger sensor lost contact, so that didn't save. Check the glove and try again.
        </p>
      )}
    </section>
  );
}

export default function Live() {
  const { connected, calibration, connect, status } = useSensor();
  const ready = connected && !!calibration;
  const reader = useSignReader(ready);
  const busy = ["Reconnecting...", "Scanning...", "Connecting..."].includes(status);

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 gap-5 px-4 pt-5 pb-28 sm:px-6 md:pb-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6 lg:py-6">
      {/* The hand */}
      <LiveHandPanel className="min-h-[380px] sm:min-h-[480px] lg:min-h-[calc(100vh-8rem)]">
        {!connected && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-ground via-ground/85 to-transparent px-6 pt-16 pb-8 text-center">
            <p className="font-display text-heading font-bold text-ink">Put on the glove to begin</p>
            <Button size="lg" onClick={connect} disabled={busy}>
              <Bluetooth className="h-5 w-5" aria-hidden />
              {busy ? "Connecting…" : "Connect glove"}
            </Button>
          </div>
        )}
      </LiveHandPanel>

      {/* What it's signing */}
      <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
        {connected && !calibration ? (
          <Calibrate />
        ) : (
          <section
            className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-card)] border border-hairline bg-surface px-6 py-8 text-center lg:min-h-[18rem]"
            aria-live="polite"
            aria-atomic="true"
          >
            <div className="flex h-[9rem] w-full items-center justify-center sm:h-[11rem]">
              {ready && reader.current ? (
                <span
                  key={reader.current}
                  className={`animate-in fade-in slide-in-from-bottom-2 break-words font-display font-extrabold leading-none text-ink duration-200 ${
                    reader.current.length === 1 ? "text-[8rem] sm:text-[10rem]" : "text-[2.75rem] sm:text-[3.75rem]"
                  }`}
                >
                  {reader.current}
                </span>
              ) : (
                <span className="block h-1.5 w-14 rounded-full bg-hairline" aria-hidden />
              )}
            </div>
            <div className="mt-6 h-1.5 w-full max-w-[14rem] overflow-hidden rounded-full bg-wash" aria-hidden>
              <div
                className="h-full origin-left rounded-full bg-ink transition-transform duration-200"
                style={{ transform: `scaleX(${ready ? reader.progress : 0})`, opacity: reader.phase === "typed" || reader.phase === "rest" ? 0.3 : 1 }}
              />
            </div>
            <p className="mt-3 min-h-[1.5rem] text-sm font-semibold text-ink-muted">
              {!ready
                ? "Waiting for the glove"
                : reader.phase === "rest"
                  ? `Got it. Rest your hand… next sign in ${reader.restSeconds}`
                  : reader.phase === "idle" && reader.text
                    ? "Now sign the next word"
                    : PHASE_TEXT[reader.phase]}
            </p>
          </section>
        )}

        <section className="rounded-[var(--radius-card)] border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-heading font-bold text-ink">Translation</h2>
            <div className="flex flex-wrap items-center gap-2">
              {!reader.personal && (
                <Segmented label="Sign type" options={SIGN_SETS} value={reader.signSet} onChange={reader.setSignSet} />
              )}
              <SpeakToggle enabled={reader.speech.enabled} onChange={reader.speech.setEnabled} supported={reader.speech.supported} />
              <Button variant="ghost" onClick={reader.clear} disabled={!reader.text} aria-label="Clear translation">
                <X className="h-4 w-4" aria-hidden /> Clear
              </Button>
            </div>
          </div>
          <div className="mt-4 min-h-[5.5rem] rounded-[var(--radius-control)] bg-wash px-4 py-4" aria-live="polite">
            {reader.sentences.length > 0 ? (
              <>
                <p className="font-display text-[1.75rem] font-semibold leading-tight text-ink sm:text-[2.25rem]">
                  {reader.sentences.join(" ")}
                </p>
                <p className="mt-2 text-sm font-semibold tracking-wide text-ink-muted" title="The signs, in ASL order">
                  {reader.text.trim()}
                </p>
              </>
            ) : (
              <p
                className={`whitespace-pre-wrap break-words font-display text-[1.75rem] font-semibold leading-tight tracking-wide sm:text-[2.25rem] ${
                  reader.text ? "text-ink" : "text-ink-faint"
                }`}
              >
                {reader.text || "Signs appear here"}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
