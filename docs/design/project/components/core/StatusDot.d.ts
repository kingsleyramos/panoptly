export interface StatusDotProps {
  status?: 'live' | 'loading' | 'idle' | 'dead' | 'crashed';
  /** Dot diameter in px. Default: 7. Use 6 in tight table rows, 8 in cell card headers. */
  size?: number;
  /** Optional inline text label */
  label?: string;
  /** Override pulse animation. Defaults true for live and loading. */
  pulse?: boolean;
  style?: React.CSSProperties;
}
