Labeled utilization bar for CPU and RAM in the inspector's Session & Resources section and the table's CPU/RAM columns.

```jsx
<ProgressMeter label="CPU" value={12} />
<ProgressMeter label="RAM" value={71} display="1.4 GB" />
{/* dense table cell — no label, thin bar */}
<ProgressMeter value={34} height={3} />
```

The bar auto-colors by utilization via the exported `meterColor()` helper: green below 60%, amber 60–85%, red above 85%. Override with `color` for non-health meters (e.g. crash-recovery progress uses crashed-purple). The readout is monospace and matches the bar color; pass `display` for non-percentage values like RAM in GB.
