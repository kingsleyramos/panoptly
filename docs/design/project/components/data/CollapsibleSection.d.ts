export interface CollapsibleSectionProps {
  /** ALLCAPS section header label */
  label: string;
  /** Optional trailing accent action in the header, e.g. { label: 'Re-test', onClick } */
  action?: { label: string; onClick: () => void };
  /** Initial open state when uncontrolled. Default true. */
  defaultOpen?: boolean;
  /** Controlled open state — pass with onToggle to manage externally */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}
