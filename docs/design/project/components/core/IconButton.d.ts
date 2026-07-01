/**
 * @startingPoint section="Components" subtitle="IconButton — square icon-only action; subtle/primary/bordered variants, active + danger booleans" viewport="700x90"
 */
export interface IconButtonProps {
  /** The icon — a Lucide icon element, e.g. `<ReloadIcon size={14} />` */
  children: React.ReactNode;
  /** Accessible label — required, since the button is icon-only */
  'aria-label': string;
  size?: 'sm' | 'md';
  /** subtle = transparent ghost (cell headers); primary = accent fill (split buttons); bordered = filled square (table rows, inspector nav) */
  variant?: 'subtle' | 'primary' | 'bordered';
  /** Toggled-on state — accent-soft fill + accent text (e.g. active mute) */
  active?: boolean;
  /** Destructive tint — red bg/border/text; pairs with `bordered` */
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
}
