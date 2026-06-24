export interface StatCounterProps {
  /** Status dot color; omit for a dotless counter (e.g. "⏸ 3 parked") */
  color?: string;
  count: number | string;
  label: string;
  style?: React.CSSProperties;
}
