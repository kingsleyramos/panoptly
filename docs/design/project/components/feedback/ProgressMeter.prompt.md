Thin labeled utilization bar for CPU and RAM in the inspector's Session & Resources rows and the table's CPU/RAM columns. A 3px track with an optional head row (dim 11px label on the left, mono tabular-nums readout on the right) stacked above the fill.

```jsx
<ProgressMeter label="CPU" value={12} display="12%" />
<ProgressMeter label="RAM" value={71} display="1.4 GB" />
{/* dense table cell — no label */}
<ProgressMeter value={34} display="34%" />
{/* live inspector meter — value + fill hidden from visual regression */}
<ProgressMeter label="CPU" value={cpu} display={`${cpu}%`} novisual />
```

The fill auto-colors by utilization via the exported `meterColor()` helper: green below 60%, amber 60–85%, red at/above 85%. Override with `color` for non-health meters. The readout is monospace with tabular-nums and takes `display` for non-percentage values like RAM in GB. Pass `novisual` on live meters — it marks the value + fill `data-novisual` so the visual-regression harness (which `display:none`s the CPU·RAM stats) doesn't flake on live numbers.
