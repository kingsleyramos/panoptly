export interface InputProps {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  /** IBM Plex Mono data typeface — always true for IPs, proxies, URLs, ports */
  mono?: boolean;
  /** Sets aria-invalid + a red (`--status-dead`) border for validation errors */
  invalid?: boolean;
  disabled?: boolean;
  style?: React.CSSProperties;
  // …plus any other native <input> attribute (type, name, onFocus, maxLength, etc.).
}
