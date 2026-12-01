/**
 * Dev only: turns a word into fake glove packets so Translate can be tested
 * without the glove. Still letters use the sign model's own handshapes; J and
 * Z replay real recordings (data/motion-replays.json, from data_collected/).
 * Loaded with a dynamic import so none of this ships in the production bundle.
 */
import replays from "../data/motion-replays.json";
import type { FlexCalibration } from "./imu";
import { REST_LABEL, type SignModel } from "./signModel";

export type SimPacket = { fingers: number[]; imu: number[] };

type Replay = { label: string; recorded: string; frames: { bends: number[]; imu: number[] }[] };

const PACKET_MS = 20; // 50 Hz, like the glove
const MOVE_MS = 250; // between shapes
const HOLD_MS = 1300; // longer than Translate's 700 ms hold plus 300 ms smoothing
const REST_MS = 500; // relaxed hand between letters, so double letters type twice
const OPEN_HAND = [0.05, 0.05, 0.05, 0.05, 0.05];

const noise = (amp: number) => (Math.random() * 2 - 1) * amp;

/** Still hand, palm level: gravity on Z, gyro near 0. */
function stillImu(): number[] {
  return [noise(15), noise(15), 1000 + noise(15), noise(2), noise(2), noise(2), 22 + noise(1), -4 + noise(1), 40 + noise(1)];
}

/** Bend 0–1 back to the raw reading the current calibration expects. */
function toRaw(bends: number[], calib: FlexCalibration): number[] {
  return bends.map((b, i) => {
    const bend = Math.max(0, Math.min(1, b + noise(0.01)));
    return Math.round(calib.open[i] + (calib.closed[i] - calib.open[i]) * bend);
  });
}

/** Letters the simulator can spell with this model. */
export function simulatableLetters(model: SignModel): Set<string> {
  const letters = new Set(model.samples.map((s) => s.label).filter((l) => l !== REST_LABEL));
  for (const r of replays as Replay[]) letters.add(r.label);
  return letters;
}

/**
 * Packets for spelling `word`, one every 20 ms. Characters the model can't
 * make are skipped. Each J or Z uses a recording picked at random.
 */
export function spellPackets(word: string, model: SignModel, calib: FlexCalibration): SimPacket[] {
  const rest = model.samples.find((s) => s.label === REST_LABEL)?.bends ?? OPEN_HAND;
  const packets: SimPacket[] = [];
  let pose = rest;

  const hold = (bends: number[], ms: number) => {
    for (let t = 0; t < ms; t += PACKET_MS) packets.push({ fingers: toRaw(bends, calib), imu: stillImu() });
    pose = bends;
  };
  const moveTo = (bends: number[]) => {
    const from = pose;
    for (let t = PACKET_MS; t <= MOVE_MS; t += PACKET_MS) {
      const k = t / MOVE_MS;
      hold(from.map((b, i) => b + (bends[i] - b) * k), PACKET_MS);
    }
    pose = bends;
  };

  hold(rest, REST_MS);
  for (const ch of word.toUpperCase()) {
    const takes = (replays as Replay[]).filter((r) => r.label === ch);
    if (takes.length) {
      const take = takes[Math.floor(Math.random() * takes.length)];
      moveTo(take.frames[0].bends);
      hold(take.frames[0].bends, 150);
      for (const f of take.frames) packets.push({ fingers: toRaw(f.bends, calib), imu: f.imu });
      pose = take.frames[take.frames.length - 1].bends;
      hold(pose, 500);
    } else {
      const sample = model.samples.find((s) => s.label === ch);
      if (!sample) continue;
      moveTo(sample.bends);
      hold(sample.bends, HOLD_MS);
    }
    moveTo(rest);
    hold(rest, REST_MS);
  }
  return packets;
}
