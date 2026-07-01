export interface CheckboxProps {
  /** true / false, or `'indeterminate'` for a mixed (partial-selection) state */
  checked?: boolean | 'indeterminate';
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  className?: string;
}
