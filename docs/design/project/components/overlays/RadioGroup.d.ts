/**
 * @startingPoint section="Components" subtitle="RadioGroup — single-choice vertical options (Radix RadioGroup)" viewport="700x200"
 */
export interface RadioOption<T extends string> {
  value: T;
  label: React.ReactNode;
  id?: string;
}

export interface RadioGroupProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<RadioOption<T>>;
  className?: string;
  'aria-label'?: string;
}
