export interface WindowControlsProps {
  /** macOS = traffic-light dots (left); Windows = ─ □ ✕ buttons (right, ✕ goes red on hover) */
  platform?: 'macOS' | 'Windows';
  style?: React.CSSProperties;
}
