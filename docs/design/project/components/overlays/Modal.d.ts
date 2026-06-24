/**
 * @startingPoint section="Components" subtitle="Modal — centered sheet shell with header, scroll body, footer" viewport="700x420"
 */
export interface ModalProps {
  open?: boolean;
  title?: string;
  subtitle?: string;
  /** Renders the ✕ close affordance and is called on click */
  onClose?: () => void;
  children?: React.ReactNode;
  /** Footer node — usually a right-aligned Cancel + primary Button pair */
  footer?: React.ReactNode;
  /** Panel width (px or CSS string). Default 580. */
  width?: number | string;
  /** Optional fixed height; otherwise content-sized up to viewport */
  height?: number | string;
  /** Backdrop blur. Default true. */
  blur?: boolean;
  style?: React.CSSProperties;
}
