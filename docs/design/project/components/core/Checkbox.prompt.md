Square selection checkbox (Radix `Checkbox.Root`). Used in cell select-mode, parked-cell rows, column-visibility menus, and export field pickers. Fixed **16×16** (`--radius-sm`), `--page` background with a 1px `--border`; checked **or** indeterminate fills `--accent-strong` (#1f6feb) with a matching border. Focus-visible draws a 2px `--accent` outline.

```jsx
import { CheckIcon, MinusIcon } from '../icons';

<Checkbox checked={sel} onCheckedChange={setSel} aria-label="Select cell" />
<Checkbox checked={col.visible} onCheckedChange={toggleCol} id="col-exit-ip" />
<Checkbox checked="indeterminate" onCheckedChange={selectAll} aria-label="Select all" />
```

The indicator is a **white Lucide icon** at 12px / strokeWidth 3: `CheckIcon` when checked, `MinusIcon` when `checked="indeterminate"` (a mixed / partial-selection state, e.g. a select-all header when only some rows are picked). Drive it with `onCheckedChange` (a `(checked: boolean) => void`) rather than raw `onChange`. Pass `id` + `aria-label` for accessible labelling; there is no size prop — the box is always 16px. For chip-style multi-select (geo, columns-as-chips), use FilterChip instead.
