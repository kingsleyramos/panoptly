Inline status tally for the scope bar's right-side aggregate counts.

```jsx
<StatCounter color="#33c46b" count={11} label="Live" />
<StatCounter color="#f3a52a" count={2}  label="Loading" />
<StatCounter color="#7b8694" count={1}  label="Idle" />
<StatCounter color="#ff5a52" count={1}  label="Dead" />
<StatCounter color="#cf5ce8" count={1}  label="Crashed" />
```

Colored dot + monospace bold count + plain label. Lay them in a `flex` row with ~13px gap, separated from non-status counts (like "⏸ 3 parked") by a 1px vertical divider. The count is always monospace; the label uses the UI font in secondary text.
