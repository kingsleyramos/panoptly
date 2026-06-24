/**
 * @startingPoint section="Components" subtitle="CellCard — a single browser cell tile for the grid" viewport="700x220"
 */
export interface CellCardProps {
  /** Monospace cell nickname, e.g. "persona-nyc-01" */
  nick: string;
  status?: 'live' | 'loading' | 'idle' | 'dead' | 'crashed';
  /** Two-letter country code shown bold in the footer */
  geoCC?: string;
  city?: string;
  /** Exit IP shown right-aligned in the footer (accent when selected) */
  exitIp?: string;
  /** Domain label printed on the page-preview placeholder */
  domain?: string;
  /** Accent border + glow ring for the selected cell */
  selected?: boolean;
  muted?: boolean;
  /** Corner badge — { label, variant } where variant is 'leader' (filled) or 'sync' (outline) */
  badge?: { label: string; variant?: 'leader' | 'sync' };
  /** Loading progress 0–100 (only when status === 'loading') */
  progress?: number;
  onClick?: () => void;
  onSolo?: () => void;
  style?: React.CSSProperties;
}
