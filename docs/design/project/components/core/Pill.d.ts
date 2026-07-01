export interface PillProps {
  /** Visual style. Default: "soft". */
  variant?: 'solid' | 'outline' | 'soft';
  /** Any CSS color — overrides the hue via the `--pill-c` CSS var.
   *  Solid pills should pass an AA-safe fill (e.g. `--accent-strong`) since text is white. */
  color?: string;
  /** Pill content — may include a leading Lucide icon element followed by text. */
  children?: React.ReactNode;
  style?: React.CSSProperties;
}
