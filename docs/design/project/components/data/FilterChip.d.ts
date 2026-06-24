export interface FilterChipProps {
  label: string;
  active?: boolean;
  /** Monospace label for IPs, proxy hosts, country codes */
  mono?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}
