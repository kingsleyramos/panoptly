export interface FilterChipProps {
  label: string;
  /** Selected/active facet — accent-soft fill + accent border + accent text. */
  active?: boolean;
  /** Quiet informational chip (e.g. a "searches across" field hint) — faint, no fill. */
  muted?: boolean;
  /** Monospace label for IPs, proxy hosts, country codes */
  mono?: boolean;
  title?: string;
  /** Clickable → renders as a <button>; omit for an inert <span>. */
  onClick?: () => void;
  style?: React.CSSProperties;
}
