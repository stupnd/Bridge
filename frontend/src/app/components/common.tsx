/** Shared building blocks so every page uses the same buttons, cards and headings. */
import { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { Bluetooth, SlidersHorizontal } from "lucide-react";
import { useSensor } from "../context/SensorContext";
import { handName, type Hand, type HandMode } from "../lib/hands";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="font-display text-title text-ink">{title}</h1>
        {description && <p className="mt-2 text-lead text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Page({ children, width = "max-w-5xl" }: { children: ReactNode; width?: string }) {
  return <div className={`${width} mx-auto px-4 pt-8 pb-28 sm:px-6 md:pt-12 md:pb-16`}>{children}</div>;
}

export function Card({ title, description, action, children, className = "" }: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[var(--radius-card)] border border-hairline bg-surface p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="font-display text-heading text-ink">{title}</h2>}
            {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-[var(--action-ink)] hover:bg-[var(--action-hover)] active:bg-ink",
  secondary: "bg-surface text-ink border border-[var(--control-border)] hover:border-ink",
  ghost: "text-ink-muted hover:text-ink hover:bg-wash",
  danger: "bg-surface text-danger border border-[var(--danger-border)] hover:bg-danger-wash",
};
const SIZES = { sm: "h-11 px-3 text-sm md:h-9", md: "h-11 px-4 text-[0.95rem]", lg: "h-12 px-6 text-base" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof SIZES = "md", className = "") {
  return `inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
}

export function Button({ variant = "primary", size = "md", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: keyof typeof SIZES;
}) {
  return <button type="button" {...props} className={buttonClass(variant, size, className)} />;
}

/** Reports a real state only (connected, calibrated, motion sensor). */
export function StatusDot({ tone }: { tone: "ok" | "warn" | "off" }) {
  const color = { ok: "bg-ok", warn: "bg-caution", off: "bg-ink-faint" }[tone];
  return <span className={`inline-block h-2 w-2 rounded-full ${color}`} aria-hidden />;
}

/**
 * Shown in place of glove-dependent content. Covers the two things every
 * glove feature needs: a connection, then a calibration.
 */
export function GloveGate({ children, needsCalibration = true, what }: {
  children: ReactNode;
  needsCalibration?: boolean;
  /** e.g. "see live translation" */
  what: string;
}) {
  const { connected, connect, calibration, setup } = useSensor();
  // Two gloves: pages built for one hand read the dominant hand's glove.
  const which = setup.mode === "two" ? `${handName(setup.dominant)} ` : "";
  if (!connected) {
    return (
      <EmptyState
        icon={<Bluetooth className="h-5 w-5" />}
        title={`Connect your ${which}glove`}
        body={`Connect the ${which}glove over Bluetooth to ${what}. Works in Chrome or Edge on a computer.`}
        action={<Button onClick={connect}>Connect {which}glove</Button>}
      />
    );
  }
  if (needsCalibration && !calibration) {
    return (
      <EmptyState
        icon={<SlidersHorizontal className="h-5 w-5" />}
        title={which ? `Calibrate your ${which}glove first` : "Calibrate first"}
        body="Calibration records your open hand and your fist, so every bend reads 0 to 100% for you. It takes about 10 seconds."
        action={<Link to="/admin/glove" className={buttonClass()}>Go to calibration</Link>}
      />
    );
  }
  return <>{children}</>;
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      {icon && <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-wash text-ink">{icon}</div>}
      <p className="font-display text-heading text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** A row of toggle buttons; exactly one is pressed. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex shrink-0 gap-1 rounded-[var(--radius-control)] bg-wash p-1 sm:inline-flex"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          disabled={disabled}
          aria-pressed={value === o.value}
          className={`h-9 min-w-[4.5rem] flex-1 whitespace-nowrap rounded-[7px] px-3 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 ease-out disabled:opacity-45 max-md:h-10 ${
            value === o.value
              ? "bg-surface text-ink shadow-[0_0_0_1px_var(--hairline)]"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const MODE_OPTIONS: { value: HandMode; label: string }[] = [
  { value: "one", label: "One hand" },
  { value: "two", label: "Two hands" },
];

const HAND_OPTIONS: { value: Hand; label: string }[] = [
  { value: "L", label: "Left" },
  { value: "R", label: "Right" },
];

/** One glove or two, and which hand is dominant. Shared app-wide (Glove and Collect pages). */
export function HandSetupPicker({ disabled }: { disabled?: boolean }) {
  const { setup, setSetup } = useSensor();
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink" aria-hidden>
          Gloves
        </p>
        <Segmented
          label="Gloves"
          options={MODE_OPTIONS}
          value={setup.mode}
          onChange={(mode) => setSetup({ ...setup, mode })}
          disabled={disabled}
        />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink" aria-hidden>
          Dominant hand
        </p>
        <Segmented
          label="Dominant hand"
          options={HAND_OPTIONS}
          value={setup.dominant}
          onChange={(dominant) => setSetup({ ...setup, dominant })}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
