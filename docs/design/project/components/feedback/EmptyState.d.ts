export interface EmptyStateProps {
  /** Large muted icon character */
  icon?: string;
  title?: string;
  /** Secondary explanatory line */
  hint?: string;
  /** Optional clear/reset action */
  actionLabel?: string;
  onAction?: () => void;
  align?: 'center' | 'left';
  style?: React.CSSProperties;
}
