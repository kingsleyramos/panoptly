/**
 * @startingPoint section="Components" subtitle="Toast — transient action feedback, bottom-right stack" viewport="700x180"
 */
export interface ToastProps {
  /** Sets the 3px left-border accent + (for loading) the leading SpinnerIcon. */
  kind?: 'info' | 'success' | 'error' | 'warning' | 'loading';
  /** Bold 13px title line. */
  message: React.ReactNode;
  /** Optional dim second line under the title. */
  description?: React.ReactNode;
  /** Optional accent action link, e.g. { label: "Undo", onClick }. */
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
  style?: React.CSSProperties;
}

/**
 * Auto-dismiss defaults per kind (ms); loading never auto-dismisses.
 * Pause-on-hover freezes the timer; toasts are updatable in place by id
 * (loading → success/error) via the sonner-shaped `toast(msg, { id })` store.
 */
export const TOAST_DURATION: Record<NonNullable<ToastProps['kind']>, number>;
