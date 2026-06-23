export interface DropdownProps {
  /** Fixed width (px or CSS string). Omit to size to content (min 144px). */
  width?: number | string;
  /** Anchor edge — left (default) or right (toolbar pills near the window edge) */
  align?: 'left' | 'right';
  children?: React.ReactNode;
  style?: React.CSSProperties;
}
