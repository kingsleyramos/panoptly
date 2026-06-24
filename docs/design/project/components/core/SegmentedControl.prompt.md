Inline tab/option switcher for binary or ternary view-mode choices. Used throughout Panoptly for Grid/Table view, All Cells/Selected, scope options, Dark/Light theme, and device-type toggles.

```jsx
<SegmentedControl
  options={[{ value: 'grid', label: 'Grid' }, { value: 'table', label: 'Table' }]}
  value={view}
  onChange={setView}
/>

<SegmentedControl
  options={[{ value: 'all', label: 'All cells' }, { value: 'sel', label: 'Selected' }]}
  value={scope}
  onChange={setScope}
/>
```

**Use cases:** Grid/Table view toggle, emulation scope, Dark/Light theme, filter scope.

Keep labels short (≤10 chars each). For 4+ options or long labels, use a dropdown instead.

**Sizes:** `sm` 26px in compact panel contexts, `md` 28px (default, toolbar), `lg` 30px for prominent dialogs.
