The shell for every centered dialog in Panoptly — Import, Settings, Grid picker, Export results, Help, Status legend, Missing credentials, Reset-grid confirm. Dims + blurs the workspace behind it. Ships in code as **`Dialog`** (`ui/Dialog.tsx`, built on Radix Dialog); the design name is Modal. Opening it hides the native cell `WebContentsView`s (which composite above the DOM) so the panel is never occluded.

```jsx
<Modal
  title="Export results"
  description="Export the results table — proxy status, exit IPs, geo, latency and more."
  width={520}
  onClose={close}
  footer={<>
    <Button variant="secondary" onClick={close}>Cancel</Button>
    <Button variant="primary" onClick={confirm}>Export</Button>
  </>}
>
  {/* modal body — sections, field pickers, etc. */}
</Modal>
```

**Default width 520px**, clamped to the viewport; dialogs range ~440–1240px (e.g. 440 legend/confirm, 520 export, wider Settings + Import sheets). The header holds the title (15px / 600) + a **CloseIcon** IconButton, with a bottom border; the body scrolls (max-height ~`calc(100vh - 64px)`); the footer is a right-aligned `flex` (gap 8px) of buttons. Backdrop is `rgba(0,0,0,.5)` + ~2px blur. Closes on the X, backdrop click, or Esc. Radix layers it above the app (overlay z 70 / content 71); stacked confirmations sit on top.
