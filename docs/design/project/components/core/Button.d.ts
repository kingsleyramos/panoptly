/**
 * @startingPoint section="Components" subtitle="Button — primary, secondary, ghost, danger, accent-ghost variants" viewport="700x120"
 */
export interface ButtonProps {
  /** Visual style variant */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent-ghost';
  /** Height tier: sm=26px, md=28px, lg=30px, xl=32px */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  disabled?: boolean;
  /** Optional leading icon — Unicode character or emoji */
  icon?: string;
  children?: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
}
