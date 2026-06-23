/**
 * @startingPoint section="Components" subtitle="DataTable — sticky-header grid table for the table view" viewport="700x300"
 */
export interface DataTableColumn {
  /** Row field key to read when no `render` is given */
  key?: string;
  /** Header label (rendered uppercase) */
  label: string;
  /** Column width — px number or CSS string; omit for 1fr */
  width?: number | string;
  align?: 'left' | 'center' | 'right';
  /** Monospace the cell content (IPs, hosts, latency, geo) */
  mono?: boolean;
  /** Custom cell renderer — return any node (Badge, StatusDot, ProgressMeter, inline Input, IconButton row…) */
  render?: (row: any, index: number) => React.ReactNode;
}

export interface DataTableRow {
  id?: string | number;
  /** Left status accent-bar color for the row */
  accent?: string;
  onClick?: () => void;
  /** plus any fields referenced by column keys */
  [key: string]: any;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  /** Min width before horizontal scroll kicks in. Default 900. */
  minWidth?: number;
  /** Row min-height in px. Default 36. */
  rowHeight?: number;
  /** Node shown when rows is empty (e.g. an <EmptyState/>) */
  emptyState?: React.ReactNode;
  style?: React.CSSProperties;
}
