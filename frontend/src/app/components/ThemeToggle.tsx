/** One button that cycles Auto → Light → Dark (see lib/theme.ts). */
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemeChoice } from "../lib/theme";

const NEXT: Record<ThemeChoice, ThemeChoice> = { auto: "light", light: "dark", dark: "auto" };
const LABEL: Record<ThemeChoice, string> = { auto: "Auto", light: "Light", dark: "Dark" };
const ICON = { auto: Monitor, light: Sun, dark: Moon };

export default function ThemeToggle() {
  const { choice, setChoice } = useTheme();
  const Icon = ICON[choice];
  return (
    <button
      type="button"
      onClick={() => setChoice(NEXT[choice])}
      className="flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:bg-wash hover:text-ink"
      title={`Theme: ${LABEL[choice]} (click for ${LABEL[NEXT[choice]]})`}
      aria-label={`Theme: ${LABEL[choice]}. Switch to ${LABEL[NEXT[choice]]}`}
    >
      <Icon className="h-4 w-4" aria-hidden />
      <span className="hidden sm:inline">{LABEL[choice]}</span>
    </button>
  );
}
