Icon-only action button. Two main forms: bordered squares (table-row actions, toolbar settings/window controls) and bare icons (cell card header actions).

```jsx
{/* table row / toolbar — bordered square */}
<IconButton icon="↻" title="Reload" onClick={reload} />
<IconButton icon="⤢" title="Solo view" onClick={solo} />
<IconButton icon="✕" variant="danger" title="Close" onClick={close} />

{/* cell card header — bare, hover-tinted */}
<IconButton icon="⏸" variant="bare" hoverColor="#3b9bff" title="Park" />
<IconButton icon="✕" variant="bare" hoverColor="#ff5a52" title="Close" />

{/* toggled on (e.g. muted) */}
<IconButton icon="🔇" variant="active" title="Unmute" />
```

**Variants**
- `secondary` — 27px bordered square; the default table/toolbar action
- `bare` — no chrome, just the glyph; cell-card header row, where space is tight. Pair with `hoverColor` to signal intent (accent for park, red for close)
- `danger` — red-tinted square for destructive close
- `active` — accent fill, for a toggled-on state (muted, selected)

**Sizes:** `sm` 24px, `md` 27px (default), `lg` 30px (toolbar).
