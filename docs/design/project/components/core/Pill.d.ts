export interface PillProps {
  /** Small caps prefix label, e.g. "EMUL" */
  label?: string;
  /** Main value text, e.g. "Desktop · 1440" */
  value?: string;
  /** Leading icon character */
  icon?: string;
  /** Status dot color (used by the Mirror pill) */
  dotColor?: string;
  /** Pulse the status dot */
  dotPulse?: boolean;
  /** Accent (on) state */
  active?: boolean;
  /** Show trailing ▾ caret. Default true. */
  caret?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}
