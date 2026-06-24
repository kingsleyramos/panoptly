/**
 * @startingPoint section="Components" subtitle="IconButton — square or bare icon-only action button" viewport="700x90"
 */
export interface IconButtonProps {
  /** Unicode icon character (↻ ⤢ ⏸ ✕ etc.) */
  icon: string;
  size?: 'sm' | 'md' | 'lg';
  /** secondary = bordered square; bare = icon only (cell headers); danger = red-tinted; active = accent state */
  variant?: 'secondary' | 'bare' | 'danger' | 'active';
  /** Color the icon shifts to on hover (defaults to primary text, or accent/red per context) */
  hoverColor?: string;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
}
