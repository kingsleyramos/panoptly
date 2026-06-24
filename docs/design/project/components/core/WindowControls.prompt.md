Native OS window chrome for the app title bar. Driven by the workspace's `platform` prop (auto/macOS/Windows).

```jsx
{/* macOS — leading traffic lights */}
<WindowControls platform="macOS" />

{/* Windows — trailing minimize / maximize / close */}
<WindowControls platform="Windows" />
```

macOS renders the three 12px traffic-light dots at the left of the toolbar; Windows renders the ─ □ ✕ button trio at the right edge, with ✕ turning red (`#C42B1C`) on hover. Place macOS controls before the workspace name and Windows controls as the last toolbar item, stretched full title-bar height.
