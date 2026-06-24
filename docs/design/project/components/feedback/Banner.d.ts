/**
 * @startingPoint section="Components" subtitle="Banner — inline status / alert callout box" viewport="700x180"
 */
export interface BannerProps {
  /** info (blue) · success (green ✓) · warning (amber ⚠) · danger (red ⚠) · secure (green ⚷ credential note) */
  type?: 'info' | 'success' | 'warning' | 'danger' | 'secure';
  /** Override the default icon for the type. Pass "" to hide it. */
  icon?: string;
  /** Bold colored lead-in phrase before the body copy */
  title?: string;
  children?: React.ReactNode;
  align?: 'start' | 'center';
  style?: React.CSSProperties;
}
