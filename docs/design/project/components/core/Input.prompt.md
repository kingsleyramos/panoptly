Dark-themed text input for search, filter, URL, IP address, proxy host, and any other data-entry field in Panoptly.

```jsx
<Input icon="⌕" placeholder="Search cells…" value={q} onInput={e => setQ(e.target.value)} style={{ width: 220 }} />
<Input placeholder="198.51.100.1" mono style={{ width: 160 }} />
<Input placeholder="us-east.gateway.io:8080" mono style={{ width: 200 }} />
<Input placeholder="example.com" disabled style={{ width: 160 }} />
```

**`mono` prop — always use for:**
- Exit IP addresses
- Proxy hostnames + ports
- URLs and domains
- Locale / timezone strings
- Any machine-generated identifier

**`icon` prop:** pass `"⌕"` for search/filter inputs. Omit for data fields.

Focus state auto-applies `--color-accent` border. Use `style` to set an explicit `width` — the component does not intrinsically size itself.
