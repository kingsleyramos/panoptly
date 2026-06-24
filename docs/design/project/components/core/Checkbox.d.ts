export interface CheckboxProps {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Box size in px. Default 16. Use 14 in dense rail rows, 18 in modals. */
  size?: number;
  style?: React.CSSProperties;
}
