The canonical status indicator for a browser cell's lifecycle state. Used in cell card
headers, table rows, search results, scope bar counts, and the status legend.

The design name is **StatusDot**; the shipped code component is **`Dot`** (`ui/Dot.tsx`).
The raw primitive is just `color` + `size` + `pulse` (a solid circle, radius 50%); the
status → color/glow semantics below are a mapping the callers apply.

```jsx
{/* Raw primitive: color + size + pulse */}
<Dot color="#33c46b" size={7} />
<Dot color="#f3a52a" pulse />

{/* Status wrapper: maps lifecycle status to color + glow (+ label) */}
<StatusDot status="live" label="Live" />
<StatusDot status="loading" size={8} />
<StatusDot status="crashed" label="Crashed" pulse={false} />
<StatusDot status="idle" size={6} />
```

**Status → color**
| status    | color   | glow |
|-----------|---------|------|
| live      | #33c46b | yes  |
| loading   | #f3a52a | yes  |
| idle      | #7b8694 | none |
| dead      | #ff5a52 | yes  |
| crashed   | #cf5ce8 | yes  |

In cells the dot carries a `0 0 <size>px <color>` glow — **idle has no glow**.

**`size`**: 6px in table rows (tight), 7px default, 8px in cell card headers (larger target).

**`pulse`**: a gentle opacity pan-pulse, auto-on for `live` and `loading`. Set `pulse={false}`
to suppress in frozen/export views.
