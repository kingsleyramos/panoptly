// Design name "Toggle"; ships in code as `Switch.tsx` (Radix Switch).
export interface ToggleProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  className?: string;
}
