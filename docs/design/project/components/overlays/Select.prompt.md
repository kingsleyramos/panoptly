Token-styled value picker — a single-value dropdown built on Radix Select (`ui/Select.tsx`), portaled and keyboard-accessible. Used in the inspector's emulation fields (device / viewport preset) and settings.

```jsx
<Select
  aria-label="Viewport preset"
  value={preset}
  onValueChange={setPreset}
  options={[
    { value: 'desktop', label: 'Desktop · 1440' },
    { value: 'laptop',  label: 'Laptop · 1280' },
    { value: 'tablet',  label: 'Tablet · 834' },
    { value: 'phone',   label: 'Phone · 390' },
  ]}
/>
```

**Trigger:** 30px tall, light `--page` fill with a 1px `--border`, the current value on the left and a **ChevronDownIcon** on the right; accent focus ring. **List:** portaled panel (panel bg, 1px border, 8px radius, shadow), `min-width` equal to the trigger. **Items:** ~28px tall, indented 26px, with a leading accent **CheckIcon** on the currently-selected value; hover lightens to `--btn`. Distinct from **Menu** (which fires actions) — Select owns and displays one value.
