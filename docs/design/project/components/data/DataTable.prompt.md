The dense, scrollable table behind the workspace's Table view (`TableView`). A sticky uppercase header over rows with a left status accent-bar, hover highlight, sortable headers, and fully custom per-column cell rendering. Columns are reorderable / toggleable app-side; the `#` anchor is sticky-left.

```jsx
import { ReloadIcon, SoloIcon, MuteIcon, ParkIcon, CloseIcon, VerifyIcon } from '../icons';

// Proxy-status badge (VERIFIED / LEAK / DOWN / CHECKING / DIRECT / — unknown)
const PSTATUS = {
  verified: { label: 'VERIFIED', color: 'var(--status-live)' },
  leak:     { label: 'LEAK',     color: 'var(--status-dead)' },
  down:     { label: 'DOWN',     color: 'var(--status-dead)' },
  checking: { label: 'CHECKING', color: 'var(--status-loading)' },
  none:     { label: 'DIRECT',   color: 'var(--faint)' },
  unknown:  { label: '—',        color: 'var(--faint)' },
};

<DataTable
  minWidth={900}
  sortKey="num" sortDir="asc" onSort={toggleSort}
  emptyState={<EmptyState title="No cells match" actionLabel="Clear filter" onAction={clear} />}
  columns={[
    { key: 'num', label: '#', width: 44, mono: true, sticky: true, sortable: true },
    { key: 'status', label: 'Browser', width: 96, sortable: true, render: r => <StatusDot status={r.status} label={r.statusLabel} /> },
    { key: 'url', label: 'URL', sortable: true, render: r => <EditableCell value={r.host} onCommit={setUrl} /> },
    { label: 'Proxy status', width: 96, render: r => <Pill style={{ color: PSTATUS[r.pstatus].color }}>{PSTATUS[r.pstatus].label}</Pill> },
    { key: 'latency', label: 'Latency', width: 72, mono: true, sortable: true, render: r => r.latencyMs != null ? `${r.latencyMs}ms` : '—' },
    { key: 'geo', label: 'Geo', width: 50, mono: true },
    { label: 'Exit IP', width: 106, mono: true, render: r => <CopyButton>{r.ip}</CopyButton> },
    { label: 'Device', width: 60, render: r => <Badge>{r.mobile ? 'MOB' : 'DSK'}</Badge> },
    { label: 'Actions', width: 165, render: r => <RowActions cell={r} icons={[ReloadIcon, SoloIcon, MuteIcon, ParkIcon, CloseIcon]} /> },
  ]}
  rows={cells.map(c => ({ id: c.id, accent: statusColor(c.status), onClick: () => select(c.id), ...c }))}
/>
```

**Composition over configuration** — every interesting cell (browser status dot + label, inline-editable URL / proxy / label, the proxy-status **badge**, latency, exit-IP copy button, device badge, CPU/RAM meters, and the quick-actions cluster) is a `render` function returning other primitives (**StatusDot**, **Pill**/**Badge**, **ProgressMeter**, **Input**, **IconButton**). The shipped columns are: **# · Browser · Label · Proxy · Type · Exit IP · Geo · City · Latency · Proxy status · URL · RAM · CPU · Actions** (RAM/CPU default-hidden; a Select-checkbox column replaces `#` in Select mode). The table itself owns the grid, sticky header, left accent bar, hover, scroll, and empty state. Set `width` per column (px) and leave flexible ones (URL) as `1fr`; the row's `accent` paints the 3px status bar. `sortable` headers toggle sort and show an **ArrowUpIcon / ArrowDownIcon** (Lucide) when active (sortable columns in code: #, Browser, Proxy, Latency, URL). The Actions column packs Lucide **IconButton**s — Reload / Solo / Mute / Park / Close (Verify appears in the bulk bar); parked rows swap these for Activate / Delete. Column resize / visibility / reorder are app-level concerns layered on top (drive `columns` from state; pair with the Columns **Popover**).
