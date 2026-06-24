/**
 * @startingPoint section="Components" subtitle="Badge — status and semantic variant chips for cell states and roles" viewport="700x80"
 */
export interface BadgeProps {
  /** Cell lifecycle status — maps to built-in color palette */
  status?: 'live' | 'loading' | 'idle' | 'dead' | 'crashed';
  /** Named semantic variant when status is not applicable */
  variant?: 'leader' | 'sync' | 'mute' | 'warn' | 'accent-soft' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  /** Apply pan-pulse animation — use on live, warn, dead */
  pulse?: boolean;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}
