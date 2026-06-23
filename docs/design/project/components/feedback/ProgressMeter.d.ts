export interface ProgressMeterProps {
  /** Left label, e.g. "CPU" or "RAM" */
  label?: string;
  /** Current value */
  value?: number;
  /** Scale max. Default 100. */
  max?: number;
  /** Override the trailing readout text (e.g. "1.4 GB"). Defaults to "NN%". */
  display?: string;
  /** Override the auto health color (green/amber/red by utilization) */
  color?: string;
  /** Bar height in px. Default 5. Use 3 in dense table cells. */
  height?: number;
  labelWidth?: number;
  style?: React.CSSProperties;
}

/** Health color from a 0–100 value: green < 60, amber 60–85, red > 85. */
export function meterColor(value: number): string;
