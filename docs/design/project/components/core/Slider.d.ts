/**
 * @startingPoint section="Components" subtitle="Slider — Radix single-thumb; 4px track, --accent range fill, 14px thumb; readout composed by caller" viewport="700x90"
 */
export interface SliderProps {
  /** Current value (single thumb). */
  value: number;
  /** Fires with the new numeric value on drag/keypress. */
  onValueChange: (value: number) => void;
  /** Lower bound. Default 0. */
  min?: number;
  /** Upper bound. Default 100. */
  max?: number;
  /** Step increment. Default 1. */
  step?: number;
  disabled?: boolean;
  className?: string;
  /**
   * Accessible name — the primitive renders no visible label. The numeric
   * readout is composed by the caller (Settings pairs a SectionLabel + a
   * mono value span with the Slider); this component is track+thumb only.
   */
  'aria-label'?: string;
}
