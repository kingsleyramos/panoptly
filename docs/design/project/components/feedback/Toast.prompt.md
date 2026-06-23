Transient feedback for actions and state changes. Stacked bottom-right above the status bar. Auto-dismiss after a few seconds, or dismiss manually.

```jsx
<Toast type="success" message="Mirror mode on · this cell is now the leader · all live cells will follow" onDismiss={dismiss} />
<Toast type="info" message="3 cells parked" actionLabel="Undo" onAction={restore} onDismiss={dismiss} />
<Toast type="error" message="Proxy host unreachable — cell stays dead" onDismiss={dismiss} />
```

**Type → left-border color:** `success` green, `info` blue, `warning` amber, `error` red.

Messages use `·` middot separators and a technical, descriptive tone. Provide `actionLabel="Undo"` for reversible destructive actions (park, discard, close). Render in a fixed bottom-right stack (336px wide, 8px gap); the container is `pointer-events:none` but each toast is `pointer-events:auto`.
