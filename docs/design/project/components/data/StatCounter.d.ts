export interface StatCounterProps {
  /** Status-dot color; omit for a dotless / icon-led entry (e.g. the parked tally). */
  color?: string;
  /** Leading icon in place of the dot — a Lucide icon element (e.g. <ParkIcon/> for parked). */
  icon?: React.ReactNode;
  /** Pulse the dot for loud, must-not-hide signals (Loading, Leak). */
  pulse?: boolean;
  count: number | string;
  label: string;
  style?: React.CSSProperties;
}
