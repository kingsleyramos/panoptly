/**
 * @startingPoint section="Components" subtitle="Badge — the status/role/type badge PATTERN, realized with the Pill primitive" viewport="700x80"
 */

/**
 * "Badge" is not a standalone `ui/` component — it is a visual PATTERN over the `Pill`
 * primitive (see Pill.d.ts): a soft / outline / solid Pill carrying a status `color`.
 * This props shape is a thin convenience wrapper that maps a status or semantic role to
 * the underlying Pill `variant` + `color`.
 */
export interface BadgeProps {
  /** Cell lifecycle status — maps to the built-in color palette (soft Pill). */
  status?: 'live' | 'loading' | 'idle' | 'dead' | 'crashed';
  /** Named semantic role when status is not applicable — maps to a Pill variant + color. */
  variant?: 'leader' | 'sync' | 'mute' | 'warn' | 'accent-soft' | 'neutral';
  /**
   * Optional leading icon: a Lucide icon element, e.g. `<WarningIcon size={12} />`.
   * (Roles supply their own default icon — leader/follower/mute/warn.)
   */
  icon?: React.ReactNode;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}
