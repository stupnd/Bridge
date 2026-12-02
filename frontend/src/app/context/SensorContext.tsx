import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { EMPTY_IMU, FlexCalibration, Frame, ImuReading, imuLooksDisconnected } from "../lib/imu";
import {
  clearFlexCalibrationStorage,
  loadFlexCalibration,
  migrateLegacyCalibration,
  rawToBendNormalized,
  rawToBendUncalibrated,
  saveFlexCalibration,
} from "../lib/flexCalibrationStorage";
import { CLOSED_RAW, OPEN_RAW, simulatedPacket } from "../lib/gloveSimulator";
import { zeroFingers } from "../lib/collectData";
import { activeHands, Hand, HANDS, HandSetup, handName, loadHandSetup, otherHand, saveHandSetup } from "../lib/hands";

const SERVICE_UUID = "3104838b-5ed7-4e6c-ac03-7823dd9d4c7b";
const CHARACTERISTIC_UUID = "77283f94-81cf-4438-be8a-642fe725ccbd";
/** BLE.setLocalName() in esp32.ino: "BridgeGlove-L" or "BridgeGlove-R", set by GLOVE_HAND. */
const gloveName = (h: Hand) => `BridgeGlove-${h}`;
/** Gloves flashed before the two-glove firmware. They can be connected as either hand. */
const LEGACY_GLOVE_NAME = "MyArduinoDevice";

// Packet layout (esp32.ino, little-endian): 9 × float32 IMU (acc mg, gyro dps, mag µT), then 5 × int32 flex.
const IMU_COUNT = 9;
const FLEX_COUNT = 5;
const FLEX_OFFSET = IMU_COUNT * 4;
const PACKET_BYTES = FLEX_OFFSET + FLEX_COUNT * 4;
const SIM_INTERVAL_MS = 20; // 50 Hz
const RECONNECT_TRIES = 5;
const RECONNECT_DELAY_MS = 2000;
const ZEROS = [0, 0, 0, 0, 0];

/** One packet as delivered to subscribers: `imu` is the same 9 values as acc/gyr/mag, flattened. */
export type SensorFrame = Frame & { imu: number[]; hand: Hand };
export type FrameListener = (frame: SensorFrame) => void;
export type SubscribeFn = (cb: FrameListener) => () => void;

/** Everything the app shows about one glove. */
export type GloveState = {
  connected: boolean;
  status: string;
  fingers: number[];
  /** Per-finger bend, 0 = straight, 1 = fully bent (raw/4095 until calibrated). */
  bends: number[];
  imu: ImuReading;
  /** False while the 9-axis sensor sends all zeros (missing or reconnecting). */
  imuLive: boolean;
  calibration: FlexCalibration | null;
  /** Names of fingers whose flex sensor reads 0: its connection is open (loose joint or cracked sensor). */
  deadFingers: string[];
};

type SensorContextType = {
  // ── The dominant hand's glove. Single-hand features (translate, learn, lab) use these. ──
  fingers: number[];
  connected: boolean;
  status: string;
  connect: () => Promise<void>;
  /** Disconnects every glove. */
  disconnect: () => void;
  fingersRef: React.MutableRefObject<number[]>;
  imu: ImuReading;
  imuRef: React.MutableRefObject<ImuReading>;
  /** Called for every packet (~50/s), without waiting for a React render. Returns an unsubscribe fn. */
  subscribe: SubscribeFn;
  /** Open-hand / fist readings; null until calibrated. */
  calibration: FlexCalibration | null;
  saveCalibration: (c: FlexCalibration) => void;
  clearCalibration: () => void;
  bends: number[];
  imuLive: boolean;

  // ── Hand setup and per-glove access ──
  /** One hand or two, and which is dominant. */
  setup: HandSetup;
  setSetup: (s: HandSetup) => void;
  /** Hands in use, dominant first. */
  hands: Hand[];
  /** True when every hand in use has a glove connected. */
  allConnected: boolean;
  gloves: Record<Hand, GloveState>;
  connectHand: (h: Hand) => Promise<void>;
  disconnectHand: (h: Hand) => void;
  subscribeHand: (h: Hand, cb: FrameListener) => () => void;
  /** Latest raw readings for a hand, updated on every packet. */
  latest: (h: Hand) => { fingers: number[]; imu: number[] };
  saveCalibrationFor: (h: Hand, c: FlexCalibration) => void;
  clearCalibrationFor: (h: Hand) => void;

  /** Dev only: fake glove frames at 50 Hz (both hands in two-hand mode) through the same subscribe() path. */
  simulating: boolean;
  setSimulating: (on: boolean) => void;
  /** Dev only: plays these packets on the dominant hand (20 ms apart), then keeps sending the last one. */
  playSimulation: (packets: { fingers: number[]; imu: number[] }[]) => void;
};

const SensorContext = createContext<SensorContextType | null>(null);

type Link = { connected: boolean; status: string };
const DISCONNECTED: Link = { connected: false, status: "Disconnected" };

function perHand<T>(make: (h: Hand) => T): Record<Hand, T> {
  return { L: make("L"), R: make("R") };
}

function loadCalibrations(dominant: Hand): Record<Hand, FlexCalibration | null> {
  migrateLegacyCalibration(dominant);
  return perHand((h) => {
    const c = loadFlexCalibration(h);
    return c ? { open: c.straight, closed: c.bent } : null;
  });
}

function bendsFor(fingers: number[], c: FlexCalibration | null): number[] {
  return fingers.map((raw, i) =>
    c ? rawToBendNormalized(raw, c.open[i], c.closed[i]) : rawToBendUncalibrated(raw)
  );
}

/** Which hand a glove's advertised name says it is; null for a legacy glove. */
function handFromName(name: string | undefined): Hand | null {
  return HANDS.find((h) => name === gloveName(h)) ?? null;
}

export function SensorProvider({ children }: { children: ReactNode }) {
  const [setup, setSetupState] = useState<HandSetup>(loadHandSetup);
  const setupRef = useRef(setup);
  setupRef.current = setup;
  const dominant = setup.dominant;
  const inUse = activeHands(setup);

  const [links, setLinks] = useState<Record<Hand, Link>>(() => perHand(() => DISCONNECTED));
  const [fingers, setFingers] = useState<Record<Hand, number[]>>(() => perHand(() => [...ZEROS]));
  const [imus, setImus] = useState<Record<Hand, ImuReading>>(() => perHand(() => EMPTY_IMU));
  const [calibrations, setCalibrations] = useState(() => loadCalibrations(setup.dominant));
  const [simulating, setSimulatingState] = useState(false);

  // Hooks in a fixed order, one ref per hand, so `fingersRef` keeps a stable identity per hand.
  const fingersRefL = useRef<number[]>([...ZEROS]);
  const fingersRefR = useRef<number[]>([...ZEROS]);
  const imuRefL = useRef<ImuReading>(EMPTY_IMU);
  const imuRefR = useRef<ImuReading>(EMPTY_IMU);
  const fingersRefs = { L: fingersRefL, R: fingersRefR };
  const imuRefs = { L: imuRefL, R: imuRefR };

  const devices = useRef<Record<Hand, BluetoothDevice | null>>(perHand(() => null));
  /** Which slot a device is plugged into; read on every packet, so a reused characteristic can't go to the wrong hand. */
  const deviceHand = useRef(new WeakMap<BluetoothDevice, Hand>());
  /** Devices and characteristics whose events are already hooked up (once each, across reconnects). */
  const watched = useRef(new WeakSet<object>());
  /** True after the user disconnects a hand, so the drop isn't auto-reconnected. */
  const userDisconnected = useRef(perHand(() => false));
  const listeners = useRef(perHand(() => new Set<FrameListener>()));
  const renderFrame = useRef<number | null>(null);
  const simTimer = useRef<number | null>(null);

  function setLink(h: Hand, link: Link) {
    setLinks((prev) => ({ ...prev, [h]: link }));
  }

  const saveCalibrationFor = useCallback((h: Hand, c: FlexCalibration) => {
    saveFlexCalibration(c.open, c.closed, h);
    setCalibrations((prev) => ({ ...prev, [h]: c }));
  }, []);

  const clearCalibrationFor = useCallback((h: Hand) => {
    clearFlexCalibrationStorage(h);
    setCalibrations((prev) => ({ ...prev, [h]: null }));
  }, []);

  const subscribeHand = useCallback((h: Hand, fn: FrameListener) => {
    listeners.current[h].add(fn);
    return () => {
      listeners.current[h].delete(fn);
    };
  }, []);

  // Stable per dominant hand, so effects that subscribe don't re-run on every packet.
  const subscribe = useCallback<SubscribeFn>((fn) => subscribeHand(dominant, fn), [dominant, subscribeHand]);

  const latest = useCallback(
    (h: Hand) => {
      const r = imuRefs[h].current;
      return { fingers: fingersRefs[h].current, imu: [...r.acc, ...r.gyr, ...r.mag] };
    },
    // The refs never change identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  function cancelPendingRender() {
    if (renderFrame.current !== null) cancelAnimationFrame(renderFrame.current);
    renderFrame.current = null;
  }

  /** Shared by Bluetooth and the simulator. */
  function emit(h: Hand, t: number, vals: number[], imuVals: number[]) {
    const reading: ImuReading = {
      acc: [imuVals[0], imuVals[1], imuVals[2]],
      gyr: [imuVals[3], imuVals[4], imuVals[5]],
      mag: [imuVals[6], imuVals[7], imuVals[8]],
    };
    fingersRefs[h].current = vals;
    imuRefs[h].current = reading;
    // Render the latest packets once per display frame rather than once per packet.
    if (renderFrame.current === null) {
      renderFrame.current = requestAnimationFrame(() => {
        renderFrame.current = null;
        setFingers({ L: [...fingersRefL.current], R: [...fingersRefR.current] });
        setImus({ L: imuRefL.current, R: imuRefR.current });
      });
    }
    const frame: SensorFrame = { t, fingers: vals, ...reading, imu: imuVals, hand: h };
    listeners.current[h].forEach((fn) => {
      try {
        fn(frame);
      } catch (err) {
        console.error("Sensor subscriber failed:", err);
      }
    });
  }

  function resetReadings(h: Hand) {
    fingersRefs[h].current = [...ZEROS];
    imuRefs[h].current = EMPTY_IMU;
    setFingers((prev) => ({ ...prev, [h]: [...ZEROS] }));
    setImus((prev) => ({ ...prev, [h]: EMPTY_IMU }));
  }

  function stopSim() {
    if (simTimer.current !== null) window.clearInterval(simTimer.current);
    simTimer.current = null;
  }

  useEffect(() => () => {
    stopSim();
    cancelPendingRender();
  }, []);

  // Screenshot builds (`vite build --mode capture`) show live pages: a simulated,
  // calibrated glove from the first frame. Never set in a production build.
  useEffect(() => {
    if (import.meta.env.VITE_CAPTURE !== "1") return;
    for (const h of activeHands(setupRef.current)) saveCalibrationFor(h, { open: [...OPEN_RAW], closed: [...CLOSED_RAW] });
    setSimulating(true);
  }, []);

  /** Opens the link to a glove that's already been chosen for hand `h` and starts its data stream. */
  async function openGlove(h: Hand, device: BluetoothDevice) {
    devices.current[h] = device;
    deviceHand.current.set(device, h);
    if (!watched.current.has(device)) {
      watched.current.add(device);
      device.addEventListener("gattserverdisconnected", () => {
        const slot = deviceHand.current.get(device);
        if (slot) void onGloveLost(slot, device);
      });
    }
    const server = await device.gatt!.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    const characteristic = await service.getCharacteristic(CHARACTERISTIC_UUID);
    await characteristic.startNotifications();
    // Chrome may hand back the same object after a reconnect; listen once, or every packet arrives twice.
    if (!watched.current.has(characteristic)) {
      watched.current.add(characteristic);
      characteristic.addEventListener("characteristicvaluechanged", (e: Event) => {
        const slot = deviceHand.current.get(device);
        if (!slot || devices.current[slot] !== device) return;
        const t = performance.now();
        const dv = (e.target as any).value as DataView;
        if (!dv || dv.byteLength < PACKET_BYTES) return;
        const imuVals: number[] = [];
        for (let i = 0; i < IMU_COUNT; i++) imuVals.push(dv.getFloat32(i * 4, true));
        const vals: number[] = [];
        for (let i = 0; i < FLEX_COUNT; i++) vals.push(dv.getInt32(FLEX_OFFSET + i * 4, true));
        emit(slot, t, vals, imuVals);
      });
    }
    setLink(h, { connected: true, status: "Connected ✓" });
  }

  // A dropped glove (loose wire, reset, out of range) reconnects in the
  // background, so it doesn't mean going through the browser's picker again.
  async function onGloveLost(h: Hand, device: BluetoothDevice) {
    setLink(h, DISCONNECTED);
    resetReadings(h);
    for (let i = 0; i < RECONNECT_TRIES && !userDisconnected.current[h] && devices.current[h] === device; i++) {
      setLink(h, { connected: false, status: "Reconnecting..." });
      try {
        await openGlove(h, device);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, RECONNECT_DELAY_MS));
      }
    }
    if (devices.current[h] === device) setLink(h, DISCONNECTED);
  }

  // After a page reload, reconnect to gloves this browser has already paired
  // with, without the picker. Only where Chrome exposes getDevices().
  useEffect(() => {
    const bt = (navigator as any).bluetooth;
    if (import.meta.env.VITE_CAPTURE === "1" || !bt?.getDevices) return;
    bt.getDevices()
      .then((found: BluetoothDevice[]) => {
        const s = setupRef.current;
        for (const h of activeHands(s)) {
          const glove =
            found.find((d) => d.name === gloveName(h)) ??
            // An old single glove: it was the dominant hand's.
            (h === s.dominant ? found.find((d) => d.name === LEGACY_GLOVE_NAME) : undefined);
          if (!glove || devices.current[h]) continue;
          userDisconnected.current[h] = false;
          setLink(h, { connected: false, status: "Reconnecting..." });
          void onGloveLost(h, glove);
        }
      })
      .catch(() => {});
  }, []);

  async function connectHand(h: Hand) {
    try {
      if (!("bluetooth" in navigator)) {
        setLink(h, { connected: false, status: "Error: Web Bluetooth not supported" });
        return;
      }
      if (simulating) setSimulating(false);
      userDisconnected.current[h] = false;
      setLink(h, { connected: false, status: "Scanning..." });
      // Match on the service every glove advertises, not only the name: with the
      // 128-bit service UUID in the advertisement, "BridgeGlove-R" doesn't fit and
      // goes in the scan response, which the browser doesn't always read. Which hand
      // a glove is gets checked by name below once it's picked.
      const device: BluetoothDevice = await (navigator as any).bluetooth.requestDevice({
        filters: [{ services: [SERVICE_UUID] }, { namePrefix: "BridgeGlove" }, { name: LEGACY_GLOVE_NAME }],
        optionalServices: [SERVICE_UUID],
      });
      const other = otherHand(h);
      if (devices.current[other] === device) {
        setLink(h, { connected: false, status: `Error: that glove is already connected as the ${handName(other)} hand` });
        return;
      }
      const named = handFromName(device.name);
      if (named && named !== h) {
        setLink(h, { connected: false, status: `Error: that's the ${handName(named)} glove` });
        return;
      }
      setLink(h, { connected: false, status: "Connecting..." });
      await openGlove(h, device);
    } catch (err) {
      // Closing the browser's device picker isn't an error worth showing.
      if (err instanceof Error && err.name === "NotFoundError") {
        setLink(h, DISCONNECTED);
        return;
      }
      setLink(h, { connected: false, status: "Error: " + (err instanceof Error ? err.message : "Unknown") });
    }
  }

  function disconnectHand(h: Hand) {
    userDisconnected.current[h] = true;
    const device = devices.current[h];
    devices.current[h] = null;
    if (device) deviceHand.current.delete(device);
    device?.gatt?.disconnect();
    setLink(h, DISCONNECTED);
    resetReadings(h);
  }

  function disconnect() {
    if (simulating) setSimulating(false);
    HANDS.forEach(disconnectHand);
  }

  function setSetup(next: HandSetup) {
    saveHandSetup(next);
    setSetupState(next);
    // A glove for a hand that's no longer in use would only confuse single-hand pages.
    const keep = activeHands(next);
    for (const h of HANDS) if (!keep.includes(h) && (devices.current[h] || links[h].connected)) disconnectHand(h);
    if (simulating) setSimulating(false);
  }

  /** Hands with no real glove connected, which the simulator can drive. */
  function simulatedHands(): Hand[] {
    return activeHands(setupRef.current).filter((h) => !devices.current[h]?.gatt?.connected);
  }

  function setSimulating(on: boolean) {
    stopSim();
    const hands = on ? simulatedHands() : HANDS.filter((h) => !devices.current[h]?.gatt?.connected);
    if (!on) {
      setSimulatingState(false);
      for (const h of hands) {
        setLink(h, DISCONNECTED);
        resetReadings(h);
      }
      return;
    }
    if (!hands.length) return; // real gloves in use
    const start = performance.now();
    simTimer.current = window.setInterval(() => {
      const t = performance.now();
      // Offset the second hand so the two don't move in lockstep.
      hands.forEach((h, i) => {
        const packet = simulatedPacket(t - start + i * 1700);
        emit(h, t, packet.fingers, packet.imu);
      });
    }, SIM_INTERVAL_MS);
    setSimulatingState(true);
    for (const h of hands) setLink(h, { connected: true, status: "Simulated glove (dev)" });
  }

  function playSimulation(packets: { fingers: number[]; imu: number[] }[]) {
    stopSim();
    const h = setupRef.current.dominant;
    if (devices.current[h]?.gatt?.connected || !packets.length) return; // real glove in use
    let i = 0;
    simTimer.current = window.setInterval(() => {
      const packet = packets[Math.min(i++, packets.length - 1)];
      emit(h, performance.now(), packet.fingers, packet.imu);
    }, SIM_INTERVAL_MS);
    setSimulatingState(true);
    setLink(h, { connected: true, status: "Simulated glove (dev)" });
  }

  const gloves = perHand<GloveState>((h) => ({
    connected: links[h].connected,
    status: links[h].status,
    fingers: fingers[h],
    bends: bendsFor(fingers[h], calibrations[h]),
    imu: imus[h],
    imuLive: !imuLooksDisconnected(imus[h]),
    calibration: calibrations[h],
    // All zeros = no packet yet, not five broken sensors.
    deadFingers: links[h].connected && fingers[h].some((v) => v !== 0) ? zeroFingers([fingers[h]]) : [],
  }));
  const d = gloves[dominant];

  return (
    <SensorContext.Provider value={{
        fingers: d.fingers,
        connected: d.connected,
        status: d.status,
        connect: () => connectHand(dominant),
        disconnect,
        fingersRef: fingersRefs[dominant],
        imu: d.imu,
        imuRef: imuRefs[dominant],
        subscribe,
        calibration: d.calibration,
        saveCalibration: (c) => saveCalibrationFor(dominant, c),
        clearCalibration: () => clearCalibrationFor(dominant),
        bends: d.bends,
        imuLive: d.imuLive,
        setup,
        setSetup,
        hands: inUse,
        allConnected: inUse.every((h) => gloves[h].connected),
        gloves,
        connectHand,
        disconnectHand,
        subscribeHand,
        latest,
        saveCalibrationFor,
        clearCalibrationFor,
        simulating,
        setSimulating,
        playSimulation,
      }}>
      {children}
    </SensorContext.Provider>
  );
}

export function useSensor() {
  const ctx = useContext(SensorContext);
  if (!ctx) throw new Error("useSensor must be used inside SensorProvider");
  return ctx;
}
