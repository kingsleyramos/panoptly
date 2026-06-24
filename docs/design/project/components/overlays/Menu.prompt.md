A list of selectable rows for inside a Dropdown — the sort, label-mode, and reload-escalation menus.

```jsx
<Dropdown width={180}>
  <Menu
    value={sortBy}
    onSelect={setSortBy}
    items={[
      { value: 'nick',    label: 'Nickname' },
      { value: 'status',  label: 'Status' },
      { value: 'latency', label: 'Latency' },
      { value: 'geo',     label: 'Geo' },
    ]}
  />
</Dropdown>

{/* reload escalation — icons, hints, divider, danger row */}
<Menu items={[
  { label: 'Normal reload', icon: '↻', divider: true },
  { label: 'Hard reload', icon: '⚡', hint: '(bypass cache)', divider: true },
  { label: 'Clear cookies + reload', icon: '⌫', divider: true },
  { label: 'Clear all storage + reload', icon: '⊗', danger: true },
]} />
```

Selected rows (value === `value`) get a trailing ✓. `danger` rows render red for destructive escalations. Rows hover to the surface-hover background. Place inside `Dropdown`; rows are full-bleed and the dropdown clips the corners.
