Multiline text input. Matches the **Input** styling (dark canvas, accent focus border) but multiline and vertically resizable; spellcheck-off is built in. Props: `value`, `onInput`/`onChange`, `placeholder`, `mono`, `rows`, `disabled`, `style`. Use `mono` for machine-readable paste (proxies, URLs) so columns align.

```jsx
<Textarea
  mono
  rows={8}
  placeholder={"host:port\nhost:port:user:pass\nsocks5://user:pass@host:port"}
  value={proxies}
  onInput={e => setProxies(e.target.value)}
/>
```

**Import-sheet usage.** The launch sheet places **three** of these side by side — **Labels** (optional) · **Proxies** · **URLs** — paired line-by-line by row index (a single URL broadcasts to all rows). Each is rendered with a synced monospace **line-number gutter** (a flex sibling driven by the textarea's `onScroll`) and `white-space:pre` / no soft-wrap so long proxy/URL tokens scroll horizontally instead of wrapping — both composed around the textarea via `style`, not built-in props. The three columns are width-resizable (drag handles between them) and share a row-resize handle with the preview table below.
