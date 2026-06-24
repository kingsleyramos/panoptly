Toolbar status pill — a clickable label+value chip that opens a popover or toggles a mode. Used for the EMUL (emulation) and Mirror controls in the title bar.

```jsx
{/* Emulation pill — opens the emulation popover */}
<Pill label="EMUL" value="Desktop · 1440" onClick={openEmul} />

{/* Mirror pill — toggles mirror mode, shows a status dot */}
<Pill value="Mirror" dotColor="#9aa3b1" caret={false} onClick={toggleMirror} />
<Pill value="Mirror · 3 followers" dotColor="#3b9bff" dotPulse active caret={false} onClick={toggleMirror} />
```

30px tall, rounded. `active` switches to the accent soft fill + border. The `label` renders as a tiny caps tag; `value` is the readable state. Use `dotColor` + `dotPulse` for live-status pills (Mirror), and `caret` to indicate it opens a dropdown.
