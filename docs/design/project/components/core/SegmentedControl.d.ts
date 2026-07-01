/**
 * @startingPoint section="Components" subtitle="SegmentedControl — Radix ToggleGroup, single-select; --accent-strong selected fill, ~26px tall" viewport="700x90"
 */
export interface SegmentedControlOption<T extends string = string> {
  value: T;
  /** Rendered content — text, or an icon + text. */
  label: React.ReactNode;
  'aria-label'?: string;
  /** Stable test hook applied to the segment. */
  testid?: string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: ReadonlyArray<SegmentedControlOption<T>>;
  /** Currently selected value (single-select — a selection is always kept). */
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
  'aria-label'?: string;
}
