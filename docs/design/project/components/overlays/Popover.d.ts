/**
 * @startingPoint section="Components" subtitle="Popover — free-content panel under a trigger (Radix Popover)" viewport="700x260"
 */
export interface PopoverProps {
  /** Trigger element — rendered with asChild, so pass a single focusable node. */
  trigger: React.ReactNode;
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  className?: string;
}
