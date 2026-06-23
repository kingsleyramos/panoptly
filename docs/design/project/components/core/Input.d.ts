export interface InputProps {
  value?: string;
  onInput?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  /** Leading icon character — use ⌕ for search fields */
  icon?: string;
  /** Switch to IBM Plex Mono — always true for IPs, proxies, URLs, ports */
  mono?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
}
