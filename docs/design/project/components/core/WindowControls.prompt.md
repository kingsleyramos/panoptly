Native OS window chrome for the app title bar. In the app this ships from `src/renderer/src/shell/topbar/WindowControls.tsx` as two exports — `WindowsControls({ isMaximized })` and `MacTrafficLights()` (not under `ui/`). This doc component folds both into one `platform` prop for the gallery.

```jsx
{/* macOS — leading traffic lights */}
<WindowControls platform="macOS" />

{/* Windows — trailing minimize / maximize / close */}
<WindowControls platform="Windows" />
<WindowControls platform="Windows" isMaximized />
```

**Windows** renders three frameless buttons at the right edge, each stretched full title-bar height with a `title` + `aria-label`:
- Minimize — `MinusIcon` (size 16)
- Maximize / Restore — `WindowMaximizeIcon` (size 13) when not maximized; `CopyIcon` (size 13) when maximized (the overlap "restore" glyph)
- Close — `CloseIcon` (size 16); class `window-controls__button--close`, hover background red `#C42B1C` with white icon

**macOS** renders three ~12px traffic-light dots at the left of the toolbar, gap 8px, each a button with `title` / `aria-label`: close (`#ff5f57`), minimize (`#febc2e`), full screen (`#28c840` green). Place macOS controls before the workspace name; place Windows controls as the last toolbar item.
