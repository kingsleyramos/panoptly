/**
 * @startingPoint section="Components" subtitle="Button — default, primary, subtle, danger variants; sm/md sizes" viewport="700x120"
 */
export interface ButtonProps {
  /** Visual style variant */
  variant?: 'default' | 'primary' | 'subtle' | 'danger';
  /** Height tier: sm=26px, md=30px */
  size?: 'sm' | 'md';
  disabled?: boolean;
  /** Optional leading icon — a Lucide icon element, e.g. `<ReloadIcon size={14} />` */
  iconLeft?: React.ReactNode;
  /** Optional trailing icon — a Lucide icon element, e.g. `<ChevronDownIcon size={14} />` */
  iconRight?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
}
