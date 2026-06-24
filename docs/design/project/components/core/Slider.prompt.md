Range slider with a monospace value readout. Used in the Settings modal — launch concurrency, inter-launch delay, memory-governor max-awake cells, and RAM budget.

```jsx
<Slider value={concurrency} min={1} max={16} onChange={setConcurrency} valueWidth={18} />
<Slider value={delay} min={0} max={2000} step={50} display={delay + 'ms'} onChange={setDelay} />
<Slider value={ramBudget} min={1} max={64} display={ramBudget + ' GB'} onChange={setRamBudget} />
```

Uses the native range input tinted with `accent-color`. Always pair with a label above or beside it (Settings lays label + slider in a column). Pass `display` for unit-suffixed values (ms, GB) and `valueWidth` to reserve space so the track doesn't shift as the number grows.
