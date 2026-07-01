The **pattern** for any panel that opens under a trigger — the shared surface behind search results, the sort / filter / label menus, the emulation popover, the grid-sizing picker, and the reload-escalation menu. It is not one shipped component: in code it is realised by three Radix-backed primitives, each with its own trio here.

- **Menu** (`ui/Menu.tsx`) — a list of selectable rows (checkmark / radio / danger / shortcut). Use for sort, label-mode, reload-escalation.
- **Select** (`ui/Select.tsx`) — a value picker: a 30px trigger with a **ChevronDownIcon**, portaled list, **CheckIcon** on the current value. Use for the inspector emulation fields + settings.
- **Popover** (`ui/Popover.tsx`) — a free-content panel (inputs, presets, sections). Backs the emulation / search / grid-sizing dropdowns.

```jsx
{/* value picker */}
<Select value={preset} onValueChange={setPreset} options={presets} />

{/* selectable rows */}
<Menu>
  <MenuTrigger asChild><Pill label="SORT" value="Latency" /></MenuTrigger>
  <MenuContent>{/* MenuItem / MenuRadioItem … */}</MenuContent>
</Menu>

{/* free content */}
<Popover trigger={<Pill label="EMUL" value="Desktop · 1440" />}>
  {/* sections, presets, inputs… */}
</Popover>
```

**Shared surface:** panel background, 1px `--border`, ~10–12px radius, dropdown shadow, portaled above the app (z-index 60), collision-flipped and offset ~6px from the trigger. Opening any of them hides the native cell views (which composite above the DOM) so the panel is never occluded. Use `align="end"` for triggers near the right window edge (EMUL, theme).
