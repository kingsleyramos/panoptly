iOS-style on/off switch for boolean settings. Used throughout the Settings modal (WebRTC guard, clear cookies, block images, auto-recovery, restore-on-startup, etc.).

```jsx
<Toggle checked={webrtcGuard} onChange={setWebrtcGuard} />
```

44×24px track, 20px knob that slides on toggle. Accent fill when on, button-gray when off. Always pair with a label + sub-description to its left in a space-between row — never use a bare toggle without a label. For 2–3 mutually exclusive options use SegmentedControl instead.
