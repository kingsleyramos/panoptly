Indeterminate loading spinner shown in a cell's page area while a navigation is in progress (alongside the top shimmer bar and "loading · NN%" text).

```jsx
<Spinner />
<Spinner size={18} />
```

Relies on the `pan-spin` keyframe (defined in `tokens/motion.css`). Defaults to loading-amber on a surface-hover track. For full-page loading use 20px; for compact cells 18px. Pair with the shimmer progress bar (`pan-shimmer`) at the top edge of the cell for the canonical loading treatment.
