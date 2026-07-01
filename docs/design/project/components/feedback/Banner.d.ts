/**
 * @startingPoint section="Components" subtitle="Banner — inline status / alert callout (composed pattern)" viewport="700x200"
 */
export interface BannerProps {
  /** info (accent) · success (green) · warning (amber) · danger (red) · secure (green credential note) */
  type?: 'info' | 'success' | 'warning' | 'danger' | 'secure';
  /** Override the default per-type Lucide icon. Pass null to hide it. */
  icon?: React.ReactNode;
  /** Bold colored lead-in phrase before the body copy */
  title?: React.ReactNode;
  children?: React.ReactNode;
  align?: 'start' | 'center';
  style?: React.CSSProperties;
}
