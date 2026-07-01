Dark-themed text input for filter, URL, IP address, proxy host, and any other data-entry field in Panoptly. The shipped primitive is a bare `<input class="input">` — full width, 30px tall, `--page` background with a 1px `--border` that turns `--accent` on focus (no glow ring; the border colour is the only focus signal). It forwards every native `<input>` attribute (`placeholder`, `value`, `onChange`, `type`, `disabled`, …); the only extra props are the booleans `mono` and `invalid`.

```jsx
import { SearchIcon } from '../icons';

<Input placeholder="198.51.100.1" mono />
<Input placeholder="us-east.gateway.io:8080" mono />
<Input placeholder="example.com" disabled />
<Input placeholder="Port" mono invalid value="99999" />

// Search field — COMPOSED, not a built-in prop: an icon element laid over the Input.
<div style={{ position: 'relative' }}>
  <SearchIcon size={15} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }} />
  <Input placeholder="Filter cells…" style={{ paddingLeft: 30 }} />
</div>
```

**`mono` prop — always use for:**
- Exit IP addresses
- Proxy hostnames + ports
- URLs and domains
- Locale / timezone strings
- Any machine-generated identifier

**`invalid` prop:** sets `aria-invalid` and swaps the border to red (`--status-dead`) for validation errors (bad proxy line, malformed port).

**No built-in leading icon.** The primitive has no `icon` prop and no `size` prop. A search input is composed by the caller (`SearchBox`): a `<SearchIcon size={15} />` is placed alongside/over the Input, not baked in. Focus auto-applies the `--accent` border. The input is full width by default; wrap it or set `style` to constrain width in a toolbar.
