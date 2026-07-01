/**
 * @startingPoint section="Components" subtitle="CellCard — a single browser cell tile for the grid" viewport="700x220"
 */
export interface CellCardProps {
  /** Monospace cell nickname / persona, e.g. "persona-nyc-01". Editable in place. */
  nick: string;
  /**
   * Browser navigation lifecycle only (NOT proxy health — that's `proxy` below).
   *  live    — page finished loading (green, pulsing dot)
   *  loading — a page is loading (amber, pulsing dot + shimmer bar)
   *  idle    — browser open, no URL yet (gray dot, no glow)
   *  dead    — navigation failed; shown as "Error" (red dot)
   *  error   — explicit error; renders identically to `dead` (red dot)
   *  crashed — renderer stopped; shows the auto-recovery overlay (purple dot)
   */
  status?: 'live' | 'loading' | 'idle' | 'dead' | 'error' | 'crashed';
  /** No page/URL yet — renders the dashed "NO URL SET" placeholder body. */
  noUrl?: boolean;
  /** Two-letter country code shown bold in the footer */
  geoCC?: string;
  city?: string;
  /** Exit IP shown right-aligned in the footer (copyable; accent when selected) */
  exitIp?: string;
  /** Domain label printed on the native-view placeholder */
  domain?: string;
  /** Effective device for the footer badge (true = MOB, false = DSK) */
  mobile?: boolean;
  /** Accent border + glow ring for the inspector-focused / selected cell */
  selected?: boolean;
  muted?: boolean;
  /**
   * Mirror-mode role pill. 'leader' = solid accent bg / white text (drives the
   * others); 'sync' = outline accent (follower, replays the leader).
   */
  mirrorRole?: 'leader' | 'sync';
  /**
   * Real-IP leak signal for the header badge:
   *  'loud'  — configured proxy but exit IP == real IP, with enforcement on
   *            (loud red "⚠ real-ip", WarningIcon)
   *  'quiet' — same leak without enforcement, or an intentionally-direct cell
   *            (quiet amber real-ip)
   */
  leak?: 'loud' | 'quiet';
  /** The leaking real IP, shown inside the leak badge. */
  realIp?: string;
  /** Loading progress 0–100 (only when status === 'loading') */
  progress?: number;
  /** Auto-recovery attempt copy for a crashed cell, e.g. "attempt 1 of 3". */
  crashMsg?: string;
  /** Live action-row icons (Lucide elements): reload / solo / mute / park / close.
   *  Suppressed on parked/placeholder cells. */
  onReload?: () => void;
  onSolo?: () => void;
  onToggleMute?: () => void;
  onPark?: () => void;
  onClose?: () => void;
  onClick?: () => void;
  style?: React.CSSProperties;
}
