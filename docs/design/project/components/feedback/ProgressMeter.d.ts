export interface ProgressMeterProps {
  /** Fill percentage, clamped to 0..100. */
  value: number;
  /** Trailing readout text (e.g. "42%" or "180MB"); mono, tabular-nums. */
  display?: React.ReactNode;
  /** Optional caption to the left of the value (e.g. "CPU"), dim 11px. */
  label?: React.ReactNode;
  /** Override the auto health color (green/amber/red by utilization). */
  color?: string;
  /** Mark the value + fill as data-novisual (non-deterministic live stats). */
  novisual?: boolean;
  className?: string;
}

/** Health color from a 0–100 value: green < 60, amber 60–85, red ≥ 85. */
export function meterColor(pct: number): string;
