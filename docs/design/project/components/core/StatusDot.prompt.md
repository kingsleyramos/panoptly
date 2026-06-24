The canonical status indicator for a browser cell's lifecycle state. Used in cell card headers, table rows, search results, scope bar counts, and status legend.

```jsx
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

**`size`**: 6px in table rows (tight), 7px default, 8px in cell card headers (larger target).

**`pulse`**: auto-on for `live` and `loading`. Explicitly set `pulse={false}` to suppress in frozen/export views.
