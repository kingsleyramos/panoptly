export interface TextareaProps {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  /** IBM Plex Mono — use for the proxy/URL paste areas so columns align */
  mono?: boolean;
  /** Sets aria-invalid + a red (`--status-dead`) border for validation errors */
  invalid?: boolean;
  rows?: number;
  disabled?: boolean;
  style?: React.CSSProperties;
  // …plus any other native <textarea> attribute (onScroll, name, wrap, etc.).
}
