export interface TextareaProps {
  value?: string;
  onInput?: (e: React.FormEvent<HTMLTextAreaElement>) => void;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  /** Monospace — use for the proxy/URL paste area */
  mono?: boolean;
  rows?: number;
  disabled?: boolean;
  style?: React.CSSProperties;
}
