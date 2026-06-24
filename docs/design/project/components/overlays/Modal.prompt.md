The shell for every centered dialog in Panoptly — Import, Settings, Grid picker, Export, New pool, Status legend, Missing credentials, confirmations. Dims + blurs the workspace behind it.

```jsx
<Modal
  title="Export cell data"
  subtitle="Export the results table — proxy status, exit IPs, geo, latency and more."
  width={580}
  onClose={close}
  footer={<>
    <Button variant="secondary" size="xl" onClick={close}>Cancel</Button>
    <Button variant="primary" size="xl" onClick={confirm}>Export CSV</Button>
  </>}
>
  {/* modal body — sections, field pickers, etc. */}
</Modal>
```

**Widths in use:** 440 (legend/confirm), 520 (new pool, missing creds), 580 (export), 720 (settings), `92%`+`height="90%"` (import sheet). The header holds title + subtitle + ✕; the body scrolls; the footer is a right-aligned `flex` of buttons (often with a left-aligned secondary note via `justify-content: space-between` — override the footer container when needed). Backdrop is `rgba(0,0,0,.45)` + 3px blur; z-index 50 (60 for confirmations stacked on top).
