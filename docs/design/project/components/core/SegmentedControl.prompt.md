Radix ToggleGroup single-select switcher for binary or ternary choices. Used throughout Panoptly for the Grid/Split/Table view switch, density, session, retries, Dark/Light theme, and similar option toggles.

```jsx
<SegmentedControl
  value={view}
  onValueChange={setView}
  options={[
    { value: 'grid', label: 'Grid' },
    { value: 'split', label: 'Split' },
    { value: 'table', label: 'Table' },
  ]}
/>

<SegmentedControl
  value={theme}
  onValueChange={setTheme}
  options={[
    { value: 'dark', label: 'Dark', 'aria-label': 'Dark theme' },
    { value: 'light', label: 'Light', 'aria-label': 'Light theme' },
  ]}
/>
```

Single-select: Radix emits `''` when the active item is re-clicked, and the component ignores it so a selection is always kept.

**Style.** The track carries a `--btn` background, a 1px `--border`, and `--radius-lg` (7px) with 2px padding and a 2px gap between items. Each segment is 20px tall (~26px overall control), padded `0 10px`, `--radius-md` (6px), font weight 500 / 12.5px, in `--dim`. Hover on an unselected segment lightens it (`--btnh` background, `--text`). The **selected** segment fills with `--accent-strong` (#1f6feb) and white text. Focus-visible draws a 2px `--accent` outline on the item.

`label` is a ReactNode — pass plain text, or an icon + text. Options may also carry an `aria-label` and a `testid`. Keep labels short; for 4+ options or long labels, prefer a dropdown. There is no size prop — the control is a single ~26px height.
