/**
 * Camera clips for recorded takes, so a take's glove data can be checked against what the
 * hand actually did. A clip starts with the countdown (so it shows the hand getting into
 * position) and ends just after the take; `offset_ms` says where in the clip the take's
 * first glove frame is, so Replay can play the two in step.
 *
 * Where clips go: on the dev server, into data_collected/raw/video/ (next to the CSV exports;
 * kept out of git, since they show people's faces). On the deployed site there's nowhere to
 * write them, so they download as files instead. They are never uploaded to Supabase.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export const SAVE_TO_DISK = import.meta.env.DEV;
/** Recording a little past the end of the take, so a late finish isn't cut off. */
export const TAIL_MS = 600;

function pickMime() {
  for (const m of ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

export type Clip = {
  /** When recording actually started (performance.now()). */
  startedAt: number;
  stop: () => Promise<Blob>;
};

/** The camera: turn it on to see a preview, and record a clip per take. */
export function useTakeCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const startCamera = useCallback(async () => {
    setError("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      streamRef.current = s;
      setStream(s);
    } catch (err) {
      setError(
        (err as Error)?.name === "NotAllowedError"
          ? "Camera access was blocked. Allow it in the address bar, then try again."
          : "Couldn't start the camera. Check no other app is using it.",
      );
    }
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  /** Starts recording a clip; resolves once the recorder is actually running. */
  const startClip = useCallback(async (): Promise<Clip | null> => {
    const s = streamRef.current;
    if (!s) return null;
    const mimeType = pickMime();
    const rec = new MediaRecorder(s, mimeType ? { mimeType, videoBitsPerSecond: 2_500_000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const startedAt = await new Promise<number>((resolve) => {
      rec.onstart = () => resolve(performance.now());
      rec.start(250);
    });
    return {
      startedAt,
      stop: () =>
        new Promise<Blob>((resolve) => {
          rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || "video/webm" }));
          rec.stop();
        }),
    };
  }, []);

  return { stream, error, startCamera, stopCamera, startClip };
}

/**
 * Saves a take's clip: to data_collected/raw/video/ on the dev server, or as a download.
 * Resolves to a short description of where it went.
 */
export async function saveClip(sampleId: string, blob: Blob, offsetMs: number, label: string): Promise<string> {
  const ext = blob.type.includes("mp4") ? "mp4" : "webm";
  if (SAVE_TO_DISK) {
    const res = await fetch(`/__local-video?sample=${encodeURIComponent(sampleId)}&offset=${Math.round(offsetMs)}&ext=${ext}`, {
      method: "POST",
      body: blob,
    });
    if (!res.ok) throw new Error(await res.text());
    return `data_collected/raw/video/${sampleId}.${ext}`;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  // The offset goes in the name, so the file still lines up when dropped into data_collected/raw/video/.
  a.download = `bridge-video-${label.replace(/[^A-Za-z0-9]+/g, "_")}-${sampleId}-offset${Math.round(offsetMs)}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "your Downloads folder (move it into data_collected/raw/video/ to watch it in Replay)";
}
