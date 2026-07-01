Small rounded chip for filter facets, search-example shortcuts, and "searches across" field hints — the geo/CC, exit-IP, URL, and proxy-host chips in the Filter dropdown, and the search "TRY" example chips. Renders as a `<button>` when clickable, otherwise an inert `<span>`.

```jsx
<FilterChip label="US" active={geo === 'US'} onClick={() => setGeo('US')} />
<FilterChip label="198.51.100.x" mono onClick={applyIp} />
<FilterChip label="status:dead" mono active onClick={apply} />
<FilterChip label="Exit IP" muted />   {/* informational field hint */}
```

24px tall, full-radius pill. Three looks: **default** (light `--btn` fill, dim text, hovers to primary text), **active** (accent-soft fill + accent border + accent text), and **muted** (transparent, faint text, a quieter border — for non-interactive "searches across" field labels). Use `mono` for machine values (IPs, CCs, proxy hosts). Wrap many chips in a `flex-wrap` row with 4–5px gaps. For a labeled on/off setting use Toggle; for multi-select with a checkmark use Checkbox.
