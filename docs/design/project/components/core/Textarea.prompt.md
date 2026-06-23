Multiline text input. The primary use is the Import sheet's paste area, where each line is a URL + proxy + optional label.

```jsx
<Textarea
  mono
  rows={8}
  placeholder={"https://example.com  socks5://user:pass@host:7001  label-01\n…one cell per line"}
  value={paste}
  onInput={e => setPaste(e.target.value)}
/>
```

Matches the **Input** styling (dark canvas, accent focus border) but multiline and vertically resizable. Use `mono` for machine-readable paste (proxies, URLs) so columns align. Disable spellcheck is built in.
