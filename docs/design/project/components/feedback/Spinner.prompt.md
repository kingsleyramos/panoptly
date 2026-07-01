Inline indeterminate spinner — a circle whose top arc is the accent color. Shown in a cell's page area while a navigation is in progress (alongside the top shimmer bar and "loading · NN%" text) and as the leading glyph of a `loading` **Toast**.

```jsx
<Spinner />
<Spinner size={16} />
```

Default 14px, 2px ring, accent top arc on a faint track (`--text` at 16%), 0.6s linear spin via the `pan-spin` keyframe (`tokens/motion.css`). Use 16px inside a loading toast; 14px inline. Pair with the shimmer progress bar (`pan-shimmer`) at the top edge of the cell for the canonical loading treatment. The registry also exposes **SpinnerIcon** (lucide `Loader2`) for the icon-slot form; this primitive is the pure-CSS ring.
