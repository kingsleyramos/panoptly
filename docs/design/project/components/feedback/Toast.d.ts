/**
 * @startingPoint section="Components" subtitle="Toast — transient action feedback with optional undo" viewport="700x140"
 */
export interface ToastProps {
  /** Sets the 3px left-border accent color */
  type?: 'success' | 'info' | 'warning' | 'error';
  message: string;
  /** Optional action button label, e.g. "Undo" */
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  style?: React.CSSProperties;
}
