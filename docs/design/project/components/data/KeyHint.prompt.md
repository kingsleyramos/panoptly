Keyboard shortcut hint — a bordered keycap glyph plus a short description. Used in the search dropdown footer and other contextual help strips.

```jsx
<KeyHint keyLabel="↵" description="filter grid" />
<KeyHint keyLabel="esc" description="clear" />
```

The keycap is monospace 10px/600 in a 16px-min-width, 16px-tall bordered box (`--btn` fill, 4px radius); the description is 11px tertiary text, 5px gap. The keycap keeps its keyboard glyph (`↵`, `esc`, `⌘K`) — these are literal key faces, not app iconography, so they stay as text rather than Lucide icons. Lay multiple hints in a `flex` row with ~12px gaps along the bottom edge of a dropdown or panel.
