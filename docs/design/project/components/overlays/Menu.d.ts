/**
 * Radix dropdown-menu primitives. Compose:
 *   <Menu><MenuTrigger asChild>…</MenuTrigger>
 *     <MenuContent><MenuItem/> … </MenuContent></Menu>
 * The card below renders a MenuContent inline to show the row types.
 */
export interface MenuContentProps {
  children: React.ReactNode;
  /** min-width in px. Default 184. */
  minWidth?: number;
  style?: React.CSSProperties;
}

export interface MenuItemProps {
  children: React.ReactNode;
  /** Render label in danger red (destructive rows). */
  danger?: boolean;
  /** Trailing dim shortcut / hint, e.g. "⌘R" or "(bypass cache)". */
  shortcut?: React.ReactNode;
  disabled?: boolean;
  onSelect?: () => void;
}

/** Toggle row — shows a leading CheckIcon when checked. */
export interface MenuCheckboxItemProps {
  children: React.ReactNode;
  checked?: boolean;
  onSelect?: () => void;
}

/** Radio row (inside a MenuRadioGroup) — shows a filled 7px CircleIcon when selected. */
export interface MenuRadioItemProps {
  children: React.ReactNode;
  value: string;
}

/** A 1px divider between groups. */
export interface MenuSeparatorProps {}

/** An uppercase faint group heading. */
export interface MenuLabelProps {
  children: React.ReactNode;
}
