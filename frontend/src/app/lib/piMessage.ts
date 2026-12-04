/**
 * Messages from the Raspberry Pi: the glove packet it confirmed the sign on, then the sign as
 * UTF-8 text (RaspPi/rasppi-test/main.py: transmit_data((data, sign))). Older Pi code sent the
 * text alone; both are read.
 */

/** The glove packet, same layout as the glove's ('<9f5i'). */
export type PiReading = { acc: number[]; gyr: number[]; mag: number[]; fingers: number[] };

const decoder = new TextDecoder();
/** 9 little-endian floats (accel, gyro, magnetometer) then 5 int32 flex readings. */
const PACKET_BYTES = 9 * 4 + 5 * 4;

export function parsePiMessage(dv: DataView): { label: string; reading: PiReading | null } {
  if (dv.byteLength > PACKET_BYTES) {
    const f = (i: number) => dv.getFloat32(i * 4, true);
    const reading = {
      acc: [f(0), f(1), f(2)],
      gyr: [f(3), f(4), f(5)],
      mag: [f(6), f(7), f(8)],
      fingers: [0, 1, 2, 3, 4].map((j) => dv.getInt32(36 + j * 4, true)),
    };
    const text = new Uint8Array(dv.buffer, dv.byteOffset + PACKET_BYTES, dv.byteLength - PACKET_BYTES);
    return { label: decoder.decode(text).trim(), reading };
  }
  return { label: decoder.decode(dv).trim(), reading: null };
}
