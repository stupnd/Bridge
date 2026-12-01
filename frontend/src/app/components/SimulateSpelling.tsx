/**
 * Dev only (shown when running `npm run dev`): spell a word with a fake glove
 * to test Translate, including J and Z, without the hardware.
 */
import { useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { useSignModel } from "../lib/signModel";
import { CLOSED_RAW, OPEN_RAW } from "../lib/gloveSimulator";
import { Button, Card } from "./common";

export default function SimulateSpelling() {
  const { connected, simulating, calibration, saveCalibration, clearCalibration, playSimulation, setSimulating } = useSensor();
  const model = useSignModel();
  const [word, setWord] = useState("JAZZ");
  const [note, setNote] = useState("");
  const realGlove = connected && !simulating;
  // True when the fake calibration below was saved, so Stop can remove it
  // before it gets used with the real glove.
  const savedFakeCalibration = useRef(false);

  async function play() {
    const { spellPackets, simulatableLetters } = await import("../lib/spellSimulator");
    // Without a saved calibration, use the simulator's own open/fist readings.
    const calib = calibration ?? { open: [...OPEN_RAW], closed: [...CLOSED_RAW] };
    if (!calibration) {
      saveCalibration(calib);
      savedFakeCalibration.current = true;
    }
    const letters = simulatableLetters(model);
    const skipped = [...new Set(word.toUpperCase().replace(/\s/g, ""))].filter((c) => !letters.has(c));
    const packets = spellPackets(word, model, calib);
    setNote(
      `Playing ${(packets.length / 50).toFixed(1)} s of fake glove data.` +
        (skipped.length ? ` Skipping ${skipped.join(" ")} (no sample).` : ""),
    );
    playSimulation(packets);
  }

  function stop() {
    setSimulating(false);
    setNote("");
    if (savedFakeCalibration.current) clearCalibration();
    savedFakeCalibration.current = false;
  }

  return (
    <Card
      className="mt-6"
      title="Test without the glove (dev)"
      description="Plays a word as fake glove data. Still letters use the model's handshapes; J and Z replay real recordings."
    >
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={word}
          onChange={(e) => setWord(e.target.value)}
          aria-label="Word to spell"
          className="min-h-11 w-48 rounded-[var(--radius-control)] border border-hairline bg-surface px-3 font-display text-lg uppercase tracking-wide text-ink"
        />
        <Button onClick={play} disabled={realGlove || !word.trim()}>
          <Play className="h-4 w-4" aria-hidden /> Spell it
        </Button>
        {simulating && (
          <Button variant="secondary" onClick={stop}>
            <Square className="h-4 w-4" aria-hidden /> Stop
          </Button>
        )}
      </div>
      <p className="mt-3 min-h-[1.25rem] text-sm text-ink-muted">
        {realGlove ? "Disconnect the glove to use this." : note}
      </p>
    </Card>
  );
}
