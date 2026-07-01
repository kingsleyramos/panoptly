/**
 * The design name is "StatusDot"; the shipped code component is `Dot` (ui/Dot.tsx).
 * The raw primitive is just `color` + `size` + `pulse` — the status semantics below
 * (which color, whether it glows) are a mapping the callers apply.
 */
export interface StatusDotProps {
  /** Cell lifecycle status — maps to the built-in color + glow palette. */
  status?: 'live' | 'loading' | 'idle' | 'dead' | 'crashed';
  /** Dot diameter in px. Default: 7. Use 6 in tight table rows, 8 in cell card headers. */
  size?: number;
  /** Optional inline text label. */
  label?: string;
  /** Gentle opacity pan-pulse (loading/verifying). Defaults true for live and loading. */
  pulse?: boolean;
  style?: React.CSSProperties;
}

/**
 * The underlying primitive as shipped in code (ui/Dot.tsx).
 * Solid circle, radius 50%. Status color/glow is applied by the caller.
 */
export interface DotProps {
  /** Any CSS color value. Default: `--dim`. */
  color?: string;
  /** Diameter in px. Default: 7. */
  size?: number;
  /** Gentle opacity pan-pulse (loading/verifying). */
  pulse?: boolean;
  style?: React.CSSProperties;
}
