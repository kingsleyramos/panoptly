Radix-based single-thumb range slider — track + thumb only, no built-in readout. Used in the Settings modal (launch concurrency, inter-launch delay, memory-governor max-awake cells, RAM budget).

```jsx
<Slider value={concurrency} min={1} max={16} onValueChange={setConcurrency} aria-label="Launch concurrency" />
<Slider value={delay} min={0} max={2000} step={50} onValueChange={setDelay} aria-label="Inter-launch delay" />
<Slider value={ramBudget} min={1} max={64} onValueChange={setRamBudget} aria-label="RAM budget" />
```

A 20px-tall / full-width control: a 4px track (`--btn` background) with the range fill in `--accent` (#3b9bff), and a 14px white thumb (1px `--border`, shadow `0 1px 2px rgba(0,0,0,.3)`). Focus-visible draws a 2px `--accent` outline offset 2px on the thumb.

The primitive does **not** render a numeric readout — that is composed by the caller. Settings lays a `SectionLabel` plus a monospace value span (with the unit, e.g. `500ms` or `12 GB`) beside/above the Slider, then wires `onValueChange` back to state. Always give the Slider an `aria-label` since it has no visible label of its own.
