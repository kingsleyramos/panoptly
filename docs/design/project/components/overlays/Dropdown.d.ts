/**
 * Dropdown is the shared *pattern* for a panel that opens under a trigger —
 * not a single shipped component. In code it is realised by three Radix-backed
 * primitives, each with its own trio: **Menu** (selectable rows), **Select**
 * (a value picker with a chevron trigger), and **Popover** (a free-content panel).
 * All three portal out, sit above the app, and hide the native cell views while open.
 */
export interface DropdownProps {
  /** Fixed width (px or CSS string). Omit to size to content (Popover min ~200; Menu min ~184). */
  width?: number | string;
  /** Anchor edge — start (default) or end (triggers near the window edge). */
  align?: 'start' | 'center' | 'end';
  children?: React.ReactNode;
  style?: React.CSSProperties;
}
