/**
 * @startingPoint section="Components" subtitle="Modal — centered dialog shell (ships as Dialog)" viewport="700x420"
 */
export interface ModalProps {
  open?: boolean;
  /** Header title, 15px / 600. */
  title?: React.ReactNode;
  /** Optional description line under the title (Radix Dialog.Description). */
  description?: React.ReactNode;
  onClose?: () => void;
  children?: React.ReactNode;
  /** Footer node — usually a right-aligned Cancel + primary Button pair (flex-end, gap 8). */
  footer?: React.ReactNode;
  /** Panel width in px, clamped to the viewport. Default 520. */
  width?: number;
  /** Backdrop blur. Default true (~2px). */
  blur?: boolean;
  style?: React.CSSProperties;
}
