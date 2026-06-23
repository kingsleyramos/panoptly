export interface SliderProps {
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number) => void;
  /** Override the readout text, e.g. "500ms" or "12 GB". Defaults to the raw value. */
  display?: string;
  /** Fixed width for the readout so the track doesn't jump. Default 42. */
  valueWidth?: number;
  style?: React.CSSProperties;
}
