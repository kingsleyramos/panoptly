Multiline text input. Matches the **Input** styling (dark `--page` canvas, 1px `--border` that turns `--accent` on focus) but multiline and vertically resizable; spellcheck-off is built in. The shipped primitive is a bare `<textarea class="textarea">` — min-height 72px, `13px`/1.5 text, `--faint` placeholder. Extra props are the booleans `mono` and `invalid`; everything else (`rows`, `placeholder`, `value`, `onChange`, `onScroll`, `disabled`, …) forwards to the native `<textarea>`. Use `mono` for machine-readable paste (proxies, URLs) so columns align.

```jsx
<Textarea
  mono
  rows={8}
  placeholder={"host:port\nhost:port:user:pass\nsocks5://user:pass@host:port"}
  value={proxies}
  onChange={e => setProxies(e.target.value)}
/>
```

**Import-sheet usage.** The launch sheet places **three** of these side by side — **Labels** (optional) · **Proxies** · **URLs** — paired line-by-line by row index (a single URL broadcasts to all rows). Each is rendered with a synced monospace **line-number gutter** (a flex sibling driven by the textarea's `onScroll`) and `white-space:pre` / no soft-wrap so long proxy/URL tokens scroll horizontally instead of wrapping — both composed around the textarea via `style`, not built-in props. The three columns are width-resizable (drag handles between them) and share a row-resize handle with the preview table below. Set `invalid` on a column to flag a paste that failed to parse.
