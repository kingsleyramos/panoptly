Absolutely-positioned popover surface anchored under its trigger. The container for the search results, sort/filter/label menus, the emulation popover, the reload-escalation menu, and the geo picker.

```jsx
<div style={{ position: 'relative' }}>
  <Pill label="EMUL" value="Desktop · 1440" onClick={toggle} />
  {open && (
    <Dropdown width={340} align="right">
      {/* sections, presets, inputs… */}
    </Dropdown>
  )}
</div>
```

Must be placed inside a `position: relative` trigger wrapper — it positions itself 6px below the trigger. Chrome surface, 11px radius, dropdown shadow, z-index 35 (sits below modals at 50). Use `align="right"` for triggers near the right window edge (EMUL, theme). For a menu of selectable rows, put a `Menu` inside it.
