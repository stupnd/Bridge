/**
 * Bluetooth link to the Raspberry Pi ("body unit"). The Pi reads the glove, runs the
 * sign model, and notifies each recognized sign as UTF-8 text, e.g. "A" or "I LOVE YOU"
 * (TransmissionHandler in RaspPi/rasppi-test/modules/bluetooth.py). The app only
 * listens: nothing is sent to the Pi.
 *
 * Kept app-wide (like SensorProvider) so the link survives moving between pages.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";

/** OUTPUT_SERVICE_UUID / OUTPUT_CHAR_UUID / DEVICE_NAME in bluetooth.py (Web Bluetooth wants lowercase). */
const PI_SERVICE_UUID = "a07498ca-ad5b-474e-940d-16f1fbe7e8cd";
const PI_CHARACTERISTIC_UUID = "51ff12bb-3ed8-46e5-b4f9-d64e2fec021b";
const PI_NAME = "Bridge-Body-Unit";
const RECONNECT_TRIES = 5;
const RECONNECT_DELAY_MS = 2000;

export type PiSign = { id: number; label: string; at: Date };
export type PiListener = (sign: PiSign) => void;

type PiContextType = {
  connected: boolean;
  status: string;
  connect: () => Promise<void>;
  disconnect: () => void;
  /** Called for every sign the Pi sends. Returns an unsubscribe fn. */
  onSign: (fn: PiListener) => () => void;
};

const PiContext = createContext<PiContextType | null>(null);
const decoder = new TextDecoder();
/**
 * The Pi has sent the glove's raw packet ('<9f5i': 9 floats + 5 ints = 56 bytes) in front of
 * each sign. Only the sign text after it is wanted; a message of just text is read whole.
 */
const GLOVE_PACKET_BYTES = 56;

function signText(dv: DataView): string {
  const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
  const text = bytes.length > GLOVE_PACKET_BYTES ? bytes.subarray(GLOVE_PACKET_BYTES) : bytes;
  // Keep only printable text, so a stray byte never shows up as a symbol.
  return decoder.decode(text).replace(/[^\x20-\x7E]/g, "").trim();
}

export function PiProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState("Disconnected");
  const deviceRef = useRef<BluetoothDevice | null>(null);
  const watched = useRef(new WeakSet<object>());
  const userDisconnected = useRef(false);
  const listeners = useRef(new Set<PiListener>());
  const nextId = useRef(1);

  const onSign = useCallback((fn: PiListener) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  function deliver(label: string) {
    const sign = { id: nextId.current++, label, at: new Date() };
    listeners.current.forEach((fn) => {
      try {
        fn(sign);
      } catch (err) {
        console.error("Pi sign listener failed:", err);
      }
    });
  }

  async function open(device: BluetoothDevice) {
    deviceRef.current = device;
    if (!watched.current.has(device)) {
      watched.current.add(device);
      device.addEventListener("gattserverdisconnected", () => onLost(device));
    }
    const server = await device.gatt!.connect();
    const service = await server.getPrimaryService(PI_SERVICE_UUID);
    const characteristic = await service.getCharacteristic(PI_CHARACTERISTIC_UUID);
    await characteristic.startNotifications();
    // Chrome may hand back the same object after a reconnect; listen once, or every sign arrives twice.
    if (!watched.current.has(characteristic)) {
      watched.current.add(characteristic);
      characteristic.addEventListener("characteristicvaluechanged", (e: Event) => {
        if (deviceRef.current !== device) return;
        const dv = (e.target as any).value as DataView | undefined;
        const label = dv ? signText(dv) : "";
        if (label) deliver(label);
      });
    }
    setConnected(true);
    setStatus("Connected ✓");
  }

  // A dropped link (Pi restarting its script, out of range) reconnects in the background.
  async function onLost(device: BluetoothDevice) {
    setConnected(false);
    for (let i = 0; i < RECONNECT_TRIES && !userDisconnected.current && deviceRef.current === device; i++) {
      setStatus("Reconnecting...");
      try {
        await open(device);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, RECONNECT_DELAY_MS));
      }
    }
    if (deviceRef.current === device) setStatus("Disconnected");
  }

  // After a reload, reconnect to a Pi this browser has already paired with, without the picker.
  useEffect(() => {
    const bt = (navigator as any).bluetooth;
    if (!bt?.getDevices) return;
    bt.getDevices()
      .then((devices: BluetoothDevice[]) => {
        const pi = devices.find((d) => d.name === PI_NAME);
        if (!pi || deviceRef.current) return;
        userDisconnected.current = false;
        setStatus("Reconnecting...");
        void onLost(pi);
      })
      .catch(() => {});
  }, []);

  async function connect() {
    try {
      if (!("bluetooth" in navigator)) {
        setStatus("Error: Web Bluetooth not supported");
        return;
      }
      userDisconnected.current = false;
      setStatus("Scanning...");
      // BlueZ doesn't always put the 128-bit service in the advertisement, so match the name too.
      const device = await (navigator as any).bluetooth.requestDevice({
        filters: [{ name: PI_NAME }, { services: [PI_SERVICE_UUID] }],
        optionalServices: [PI_SERVICE_UUID],
      });
      setStatus("Connecting...");
      await open(device);
    } catch (err) {
      if (err instanceof Error && err.name === "NotFoundError") {
        setStatus("Disconnected");
        return;
      }
      setStatus("Error: " + (err instanceof Error ? err.message : "Unknown"));
    }
  }

  function disconnect() {
    userDisconnected.current = true;
    deviceRef.current?.gatt?.disconnect();
    deviceRef.current = null;
    setConnected(false);
    setStatus("Disconnected");
  }

  return (
    <PiContext.Provider value={{ connected, status, connect, disconnect, onSign }}>{children}</PiContext.Provider>
  );
}

export function usePi() {
  const ctx = useContext(PiContext);
  if (!ctx) throw new Error("usePi must be used inside PiProvider");
  return ctx;
}
