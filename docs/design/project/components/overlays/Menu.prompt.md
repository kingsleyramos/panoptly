The dropdown menu — a portaled panel of selectable rows. Ships as Radix primitives (`ui/Menu.tsx`): compose a `<Menu>` (root + trigger) with a `<MenuContent>` of rows. Used by the sort menu, label-mode menu, the launch split-button menu (**Reset grid…**), and the reload-escalation menu.

```jsx
<Menu>
  <MenuTrigger asChild><Pill label="SORT" value="Latency" /></MenuTrigger>
  <MenuContent>
    <MenuLabel>Sort by</MenuLabel>
    <MenuRadioGroup value={sortBy} onValueChange={setSortBy}>
      <MenuRadioItem value="nick">Nickname</MenuRadioItem>
      <MenuRadioItem value="latency">Latency</MenuRadioItem>
    </MenuRadioGroup>
    <MenuSeparator />
    <MenuCheckboxItem checked={desc} onCheckedChange={setDesc}>Descending</MenuCheckboxItem>
    <MenuSeparator />
    <MenuItem shortcut="⌘R">Normal reload</MenuItem>
    <MenuItem shortcut="(bypass cache)">Hard reload</MenuItem>
    <MenuItem danger>Clear all storage + reload</MenuItem>
  </MenuContent>
</Menu>
```

**Panel:** portaled, `min-width` ~184px, 4px padding, panel background + 1px border, 8px radius, dropdown shadow, offset ~6px from the trigger. **Rows** are ~30px tall (8px padding, 6px radius) and lighten to `--btn` on hover; disabled rows are faint and inert. `MenuItem` takes `danger` (red label, red-tinted hover) and a trailing dim `shortcut`. `MenuCheckboxItem` shows a leading **CheckIcon** when checked; `MenuRadioItem` a filled 7px **CircleIcon** when selected (both indented 26px for the indicator). `MenuSeparator` is a 1px divider; `MenuLabel` is an uppercase faint group heading.
