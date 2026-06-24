The dense, scrollable table behind the workspace's Table view. A sticky uppercase header over rows with an optional left status accent-bar, hover highlight, and fully custom per-column cell rendering.

```jsx
<DataTable
  minWidth={900}
  emptyState={<EmptyState title="No cells match" actionLabel="Clear filter" onAction={clear} />}
  columns={[
    { key: 'slot', label: '#', width: 44, mono: true },
    { label: 'Status', width: 110, render: r => <StatusDot status={r.status} label={r.statusLabel} /> },
    { key: 'nick', label: 'Nickname', width: 150, mono: true },
    { label: 'Type', width: 70, render: r => <Badge variant="accent-soft">{r.proxyType}</Badge> },
    { key: 'exitIp', label: 'Exit IP', width: 120, mono: true },
    { key: 'geoCC', label: 'Geo', width: 56, mono: true },
    { label: 'CPU', width: 90, render: r => <ProgressMeter value={r.cpu} height={3} /> },
    { label: '', width: 150, render: r => <RowActions cell={r} /> },
  ]}
  rows={cells.map(c => ({ id: c.id, accent: statusColor(c.status), onClick: () => select(c.id), ...c }))}
/>
```

**Composition over configuration** — every interesting cell (status, type badge, CPU/RAM meters, inline-editable nick/proxy/URL, the quick-actions cluster) is a `render` function returning other primitives (**StatusDot**, **Badge**, **ProgressMeter**, **Input**, **IconButton**). The table itself only owns the grid, sticky header, accent bar, hover, scroll, and empty state. Set `width` per column (px) and leave flexible ones as `1fr`; the row's `accent` paints the 3px status bar on the left. Column resize/visibility and sort are app-level concerns layered on top (drive `columns` from state; pair with the Column-visibility **Modal** and a sort **Menu**).
