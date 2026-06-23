Square selection checkbox. Used in cell select-mode, parked-cell rows, column-visibility menus, and export field pickers.

```jsx
<Checkbox checked={sel} onChange={setSel} />
<Checkbox checked={col.visible} onChange={toggleCol} size={18} />
```

Accent-filled with a white `✓` when checked; tertiary outline when unchecked. Use `size` 14 in the rail's dense parked rows, 16 default, 18 in modal field pickers. For chip-style multi-select (geo, columns-as-chips), use FilterChip instead.
