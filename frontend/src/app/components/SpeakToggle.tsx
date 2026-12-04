/** On/off button for reading typed signs aloud (see lib/speech.ts). */
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "./common";

export default function SpeakToggle({ enabled, onChange, supported }: {
  enabled: boolean;
  onChange: (on: boolean) => void;
  supported: boolean;
}) {
  if (!supported) return null;
  return (
    <Button
      variant={enabled ? "primary" : "secondary"}
      onClick={() => onChange(!enabled)}
      aria-pressed={enabled}
      title={enabled ? "Stop reading signs aloud" : "Read each sign aloud"}
    >
      {enabled ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
      Speak {enabled ? "on" : "off"}
    </Button>
  );
}
