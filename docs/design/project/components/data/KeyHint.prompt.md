Keyboard shortcut hint — a bordered keycap glyph plus a short description. Used in the search dropdown footer and other contextual help strips.

```jsx
<KeyHint keyLabel="↵" description="filter grid" />
<KeyHint keyLabel="esc" description="clear" />
```

The keycap is monospace 9px in a 4px-radius bordered box; the description is 10px tertiary text. Lay multiple hints in a `flex` row with ~12px gaps along the bottom edge of a dropdown or panel.
