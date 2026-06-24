export interface SegmentedControlOption {
  value: string;
  label: string;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  /** Currently selected value */
  value: string;
  onChange?: (value: string) => void;
  size?: 'sm' | 'md' | 'lg';
}
