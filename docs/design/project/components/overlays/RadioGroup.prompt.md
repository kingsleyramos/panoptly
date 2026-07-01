Single-choice vertical option list — Radix RadioGroup (`ui/RadioGroup.tsx`). Used in the Export Results dialog to pick the output format (CSV / TSV / JSON).

```jsx
<RadioGroup
  aria-label="Format"
  value={format}
  onValueChange={setFormat}
  options={[
    { value: 'csv',  label: 'CSV (comma-separated)' },
    { value: 'tsv',  label: 'TSV (tab-separated, for spreadsheets)' },
    { value: 'json', label: 'JSON' },
  ]}
/>
```

Options stack vertically (8px gap); each row is a clickable label + a 16px circular radio. The selected radio takes an accent border with an 8px accent inner dot; unselected radios show a 1px `--border` on the `--page` fill. Radios are keyboard-navigable (arrow keys) with an accent focus ring. Use this for a small, always-visible set of mutually-exclusive choices; for a compact space-saving single value use **Select** instead.
