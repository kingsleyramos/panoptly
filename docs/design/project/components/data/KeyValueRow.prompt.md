The label↔value detail row that fills the inspector's sections (Network, Proxy, Identity & Emulation, Session & Resources) and elsewhere data is presented as field pairs.

```jsx
<KeyValueRow label="Exit IP" value="198.51.100.42" mono valueColor="var(--color-accent)" onValueClick={copy} />
<KeyValueRow label="Latency" value="142ms" mono valueColor="#33c46b" />
<KeyValueRow label="Viewport / zoom" value="1440×900 · 100%" mono override />
<KeyValueRow label="Geolocation" value="New York · en-US" action={{ label: 'Change', onClick: openGeoPicker }} />
```

Label is secondary text on the left; value is primary (or `valueColor` for health/status) mono, tabular-nums, right-aligned and ellipsized. Use `mono` for any machine value. The `override` marker (amber **OverrideMarkIcon**, a Lucide diamond) flags a per-cell value that differs from the global default. `onValueClick` makes the value copy-on-click (exit IP, proxy string); `action` adds a trailing accent link (Change, Edit, Re-test). Rows are 12.5px with 4px vertical padding; stack them directly inside a CollapsibleSection.
