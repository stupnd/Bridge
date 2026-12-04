/**
 * Display mode: shows only what the Raspberry Pi recognizes. The Pi reads the glove
 * and runs the model; this page connects to the Pi, not the glove (a glove can only
 * be connected to one device at a time, so the browser lets go of it here).
 */
import { useEffect, useRef, useState } from "react";
import { Delete, Maximize, Minimize, Radio, Space, X } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { usePi, type PiReading, type PiSign } from "../context/PiContext";
import { useSensor } from "../context/SensorContext";
import { Button, Card, EmptyState, Page, PageHeader, StatusDot } from "../components/common";
import { appendSign } from "../lib/signText";
import { useSpeech } from "../lib/speech";
import SpeakToggle from "../components/SpeakToggle";
import { FINGERS } from "../lib/fingers";

gsap.registerPlugin(useGSAP);

const HISTORY = 12;

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Display() {
  const pi = usePi();
  const glove = useSensor();
  const [text, setText] = useState("");
  const [history, setHistory] = useState<PiSign[]>([]);
  const [releasedGlove, setReleasedGlove] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // The Pi may also be speaking through its own speaker; this reads signs aloud on this computer.
  const speech = useSpeech();
  const speakRef = useRef(speech.speak);
  speakRef.current = speech.speak;

  // The Pi needs the glove: if this browser holds it, let it go.
  useEffect(() => {
    if (glove.connected && !glove.simulating) {
      glove.disconnect();
      setReleasedGlove(true);
    }
  }, [glove.connected]);

  useEffect(
    () =>
      pi.onSign((sign) => {
        setText((t) => appendSign(t, sign.label));
        setHistory((h) => [sign, ...h].slice(0, HISTORY));
        speakRef.current(sign.label);
      }),
    [pi.onSign]
  );

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen();
  }

  const latest = history[0];
  useGSAP(
    () => {
      if (!latest || prefersReduced()) return;
      gsap.fromTo(".js-latest", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.24, ease: "power2.out" });
    },
    { scope: root, dependencies: [latest?.id] }
  );

  const busy = ["Scanning...", "Connecting...", "Reconnecting..."].includes(pi.status);

  return (
    <div ref={root} className={fullscreen ? "flex min-h-screen flex-col justify-center bg-ground" : ""}>
      <Page width="max-w-6xl">
        {!fullscreen && (
          <PageHeader
            title="Display"
            description="Shows the signs the Raspberry Pi recognizes. The Pi reads the glove and runs the model; this page only displays what it sends."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {pi.connected && (
                  <Button variant="secondary" onClick={pi.disconnect}>
                    Disconnect Pi
                  </Button>
                )}
                <SpeakToggle enabled={speech.enabled} onChange={speech.setEnabled} supported={speech.supported} />
                <Button variant="secondary" onClick={toggleFullscreen} aria-label="Full screen">
                  <Maximize className="h-4 w-4" aria-hidden /> Full screen
                </Button>
              </div>
            }
          />
        )}

        {!fullscreen && (
          <div className="mb-5 space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <StatusDot tone={pi.connected ? "ok" : busy ? "warn" : "off"} />
              Raspberry Pi: {pi.status}
            </p>
            {releasedGlove && (
              <p className="rounded-[var(--radius-control)] bg-wash px-3.5 py-2.5 text-sm text-ink">
                The glove was disconnected from this browser so the Pi can connect to it.
              </p>
            )}
          </div>
        )}

        {!pi.connected && history.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Radio className="h-5 w-5" />}
              title="Connect to the Raspberry Pi"
              body="Start the Pi's script (it advertises as Bridge-Body-Unit), then connect. Works in Chrome or Edge on a computer."
              action={
                <Button onClick={pi.connect} disabled={busy}>
                  Connect to Pi
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-6">
            <Card className="flex flex-col">
              <div className="flex flex-1 flex-col items-center justify-center py-4 text-center lg:min-h-[20rem]" aria-live="polite">
                <p className="text-sm font-semibold text-ink-muted">{pi.connected ? "Latest sign" : "Pi disconnected"}</p>
                <div className="mt-2 flex min-h-[9rem] w-full items-center justify-center sm:min-h-[11.5rem]">
                  {latest ? (
                    <span
                      className={`js-latest break-words font-display font-extrabold leading-none text-ink ${
                        latest.label.length === 1 ? "text-[8.5rem] sm:text-[11rem]" : "text-[3rem] sm:text-[4.5rem]"
                      }`}
                    >
                      {latest.label}
                    </span>
                  ) : (
                    <span className="block h-1.5 w-14 rounded-full bg-hairline" aria-hidden />
                  )}
                </div>
                <p className="mt-3 min-h-[1.5rem] text-sm text-ink-muted">
                  {latest ? `Received ${latest.at.toLocaleTimeString()}` : "Waiting for the Pi to recognize a sign…"}
                </p>
                {latest?.reading && !fullscreen && <GloveReading reading={latest.reading} />}
              </div>
              {fullscreen && (
                <Button variant="ghost" size="sm" className="self-end" onClick={toggleFullscreen}>
                  <Minimize className="h-4 w-4" aria-hidden /> Exit full screen
                </Button>
              )}
            </Card>

            <Card title="Recent signs" description={fullscreen ? undefined : "Exactly what the Pi sent, newest first."}>
              {history.length ? (
                <ol className="divide-y divide-hairline">
                  {history.map((s) => (
                    <li key={s.id} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="font-display text-lg font-bold text-ink">{s.label}</span>
                      <span className="text-xs tabular text-ink-muted">{s.at.toLocaleTimeString()}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-ink-muted">Nothing yet.</p>
              )}
            </Card>

            <Card className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-heading text-ink">Text</h2>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setText((t) => t + " ")} aria-label="Add space">
                    <Space className="h-4 w-4" aria-hidden /> Space
                  </Button>
                  <Button variant="secondary" onClick={() => setText((t) => t.slice(0, -1))} disabled={!text} aria-label="Delete last character">
                    <Delete className="h-4 w-4" aria-hidden /> Delete
                  </Button>
                  <Button variant="ghost" onClick={() => setText("")} disabled={!text}>
                    <X className="h-4 w-4" aria-hidden /> Clear
                  </Button>
                </div>
              </div>
              <div className="mt-4 min-h-[7.5rem] rounded-[var(--radius-control)] bg-wash px-4 py-4 sm:px-5" aria-live="polite">
                <p
                  className={`whitespace-pre-wrap break-words font-display text-[2rem] font-semibold leading-tight tracking-wide sm:text-[2.5rem] ${
                    text ? "text-ink" : "text-ink-faint"
                  }`}
                >
                  {text || "Signs from the Pi appear here"}
                </p>
              </div>
            </Card>
          </div>
        )}
      </Page>
    </div>
  );
}

/** The glove packet the Pi recognized the sign on: raw finger readings and the motion sensor. */
function GloveReading({ reading }: { reading: PiReading }) {
  const g = (v: number) => (v / 1000).toFixed(2);
  const motionOff = Math.hypot(...reading.acc) < 50;
  return (
    <div className="mt-5 w-full max-w-md rounded-[var(--radius-control)] border border-hairline px-4 py-3 text-left">
      <p className="text-xs font-semibold text-ink-muted">Glove reading when it was recognized</p>
      <dl className="mt-2 grid grid-cols-5 gap-2">
        {FINGERS.map((f, i) => (
          <div key={f.key}>
            <dt className="text-[11px] font-semibold" style={{ color: f.color }}>
              {f.name}
            </dt>
            <dd className="font-display text-base font-bold tabular text-ink">{reading.fingers[i]}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs tabular text-ink-muted">
        {motionOff
          ? "Motion sensor: no reading (it dropped out)"
          : `Tilt (g) x ${g(reading.acc[0])}  y ${g(reading.acc[1])}  z ${g(reading.acc[2])} · Turning (°/s) ${reading.gyr.map((v) => v.toFixed(0)).join(" / ")}`}
      </p>
    </div>
  );
}
