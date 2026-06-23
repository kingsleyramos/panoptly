Centered placeholder for no-results and empty conditions — the search "No cells match" dropdown state and the filtered table empty state.

```jsx
<EmptyState
  icon="⌕"
  title="No cells match"
  hint="Try a nickname, status, country code, IP, or proxy host."
  actionLabel="Clear search"
  onAction={clearSearch}
/>
```

Keep titles short and literal; hints suggest a recovery path; the action button resets the condition. The cell's own idle state ("idle · no session / click to launch") is a lighter inline variant — use `align="left"` and omit the icon for that compact in-cell form.
