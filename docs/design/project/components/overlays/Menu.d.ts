export interface MenuItem {
  /** Stable value; also used to derive the active checkmark vs `value` prop */
  value?: string;
  label: string;
  /** Leading icon character */
  icon?: string;
  /** Trailing dim hint, e.g. "(bypass cache)" */
  hint?: string;
  /** Force the ✓ active marker independent of selected value */
  active?: boolean;
  /** Render label in danger red (destructive rows) */
  danger?: boolean;
  /** Draw a divider under this row */
  divider?: boolean;
  onClick?: () => void;
}

export interface MenuProps {
  items: MenuItem[];
  /** Selected value — rows whose value matches show a ✓ */
  value?: string;
  onSelect?: (value: string) => void;
  style?: React.CSSProperties;
}
