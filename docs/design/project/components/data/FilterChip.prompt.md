Small toggleable chip for quick filter values and search suggestions — geo/CC, exit-IP, URL, and proxy-host chips in the Filter dropdown, and the search "TRY" example chips.

```jsx
<FilterChip label="US" active={geo === 'US'} onClick={() => setGeo('US')} />
<FilterChip label="198.51.100.x" mono onClick={applyIp} />
<FilterChip label="status:dead" mono active onClick={apply} />
```

22px tall, 6px radius. Active = accent soft fill + accent border + accent text; inactive hovers from secondary to primary text. Use `mono` for machine values (IPs, CCs, proxy hosts). Wrap many chips in a `flex-wrap` row with 4–5px gaps. For a labeled on/off setting use Toggle; for multi-select with a checkmark use Checkbox.
