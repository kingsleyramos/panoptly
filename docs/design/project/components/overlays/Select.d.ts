/**
 * @startingPoint section="Components" subtitle="Select — token-styled value picker (Radix Select)" viewport="700x220"
 */
export interface SelectOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

export interface SelectProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<SelectOption<T>>;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}
