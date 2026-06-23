export interface KeyHintProps {
  /** The key glyph, e.g. "↵", "esc", "⌘K" */
  keyLabel: string;
  /** What the key does */
  description?: string;
  style?: React.CSSProperties;
}
