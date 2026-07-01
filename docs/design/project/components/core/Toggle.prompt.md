On/off switch for boolean settings (Radix Switch). Used throughout the Settings modal (WebRTC guard, clear cookies, block images, auto-recovery, restore-on-startup, etc.). **Note:** the design-system name is **Toggle**, but it ships in code as `Switch.tsx`.

```jsx
<Toggle checked={webrtcGuard} onCheckedChange={setWebrtcGuard} id="webrtc-guard" aria-label="WebRTC guard" />
```

44×24px track (radius-full, 1px `--border`) with a 20px white thumb that slides `2px → 20px` on check. Off is `--btn` gray; on fills `--accent-strong` (#1f6feb) with a matching border. Focus-visible draws a 2px `--accent` outline (2px offset). Drive it with `onCheckedChange` (a `(checked: boolean) => void`) rather than raw `onChange`; pass `id` + `aria-label` for accessible labelling and `disabled` to lock it. Always pair with a label + sub-description to its left in a space-between row — never a bare toggle without a label. For 2–3 mutually exclusive options use SegmentedControl instead.
