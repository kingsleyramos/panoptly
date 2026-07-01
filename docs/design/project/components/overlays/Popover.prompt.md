Free-content panel anchored under a focusable trigger — Radix Popover (`ui/Popover.tsx`). The generic backing for the **Dropdown** pattern when the panel holds arbitrary content (sections, presets, inputs) rather than a row list: the emulation popover, the search results panel, and the grid-sizing picker.

```jsx
<Popover trigger={<Pill label="EMUL" value="Desktop · 1440" />} align="end">
  <SectionLabel>Viewport</SectionLabel>
  {/* presets, inputs, toggles… */}
</Popover>
```

Pass a single focusable node as `trigger` (rendered `asChild`). The panel portals out and sits above the app (z-index 60): panel background, 8px padding, 1px `--border`, ~10px radius, dropdown shadow, offset ~6px from the trigger with `collisionPadding` so it flips near an edge; `min-width` ~200px. Opening it hides the native cell views (which composite above the DOM). Use `side` / `align` to steer placement — `align="end"` for triggers near the right window edge. For a menu of selectable rows, reach for **Menu**; for a single value, **Select**.
