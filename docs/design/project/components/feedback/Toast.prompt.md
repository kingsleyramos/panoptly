Transient feedback for actions and state changes. Fixed bottom-right stack (360px wide, 8px gap) above the status bar, fading + sliding in (~0.18s). Auto-dismiss after a per-kind timeout, or dismiss manually with the trailing CloseIcon. Backed by a sonner-shaped module store (`toast.success('…')`, `const id = toast.loading('…'); … toast.success(msg, { id })`), so a `loading` toast can be updated in place to its result.

```jsx
<Toast kind="loading" message="Verifying proxy…" onDismiss={dismiss} />
<Toast kind="success" message="Mirror mode on" description="This cell leads · all live cells follow" onDismiss={dismiss} />
<Toast kind="info" message="3 cells parked" action={{ label: 'Undo', onClick: restore }} onDismiss={dismiss} />
<Toast kind="error" message="Proxy host unreachable — cell stays dead" onDismiss={dismiss} />
```

**Kind → left-border color + auto-dismiss:** `info` accent 3500ms · `success` green 3500ms · `error` red 6000ms · `warning` amber 5000ms · `loading` accent, never auto-dismisses (shows a leading **SpinnerIcon**). Structure per toast: `[loading SpinnerIcon?] · [title (bold 13px) + optional dim description + optional accent action link] · [CloseIcon]`.

Messages use `·` middot separators and a technical, descriptive tone. Provide an `action` (typically "Undo") for reversible destructive actions (park, discard, close). Pause-on-hover freezes the dismiss timer and rearms on leave. The container is `pointer-events:none`; each toast is `pointer-events:auto`.
