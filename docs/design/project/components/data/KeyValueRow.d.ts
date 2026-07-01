export interface KeyValueRowProps {
  /** Left-side field name */
  label: string;
  /** Right-side value */
  value: React.ReactNode;
  /** Override the value color (e.g. status / latency health color) */
  valueColor?: string;
  /** Monospace the value — for IPs, viewports, hosts, locales, latency */
  mono?: boolean;
  /** Show the amber override marker (OverrideMarkIcon — per-cell value differs from the global default) */
  override?: boolean;
  /** Click handler on the value (e.g. copy exit IP) */
  onValueClick?: () => void;
  /** Optional trailing accent action link, e.g. { label: 'Change', onClick } */
  action?: { label: string; onClick: () => void };
  style?: React.CSSProperties;
}
