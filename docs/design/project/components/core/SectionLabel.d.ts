export interface SectionLabelProps {
  children?: React.ReactNode;
  /** normal = .5px (default), wide = .7px (rail headers like WORKSPACE) */
  tracking?: 'normal' | 'wide';
  style?: React.CSSProperties;
}
