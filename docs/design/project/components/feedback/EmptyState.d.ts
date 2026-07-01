export interface EmptyStateProps {
  /** Large muted Lucide icon element (e.g. <SearchIcon size={18} />). */
  icon?: React.ReactNode;
  title?: React.ReactNode;
  /** Secondary explanatory line */
  hint?: React.ReactNode;
  /** Optional clear/reset action */
  actionLabel?: string;
  onAction?: () => void;
  align?: 'center' | 'left';
  style?: React.CSSProperties;
}
