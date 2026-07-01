Centered placeholder for no-results and empty conditions — the search "No cells match" dropdown state and the filtered table empty state. A **composed pattern**: a large muted **Lucide** icon (e.g. `<SearchIcon size={18} />`), a short headline, a hint, and an optional clear action.

```jsx
<EmptyState
  icon={<SearchIcon size={18} />}
  title="No cells match"
  hint="Try a label, status, country code, IP, proxy host, URL, or page title."
  actionLabel="Clear search"
  onAction={clearSearch}
/>
```

Keep titles short and literal; hints suggest a recovery path; the action button resets the condition. Icons are real Lucide elements from the registry, not Unicode. The table's filtered-empty variant is a single "No cells match "…"." row with an inline clear link. The cell's own idle state ("idle · no session / click to launch") is a lighter inline variant — use `align="left"` and omit the icon for that compact in-cell form.
