The core unit of the workspace — one browser session rendered as a grid tile. Header (status dot + nick + role badge + action icons), page-preview area (state-dependent), and footer (geo + exit IP).

```jsx
<CellCard nick="persona-nyc-01" status="live" geoCC="US" city="New York"
  exitIp="198.51.100.42" domain="checkout.store.io"
  selected badge={{ label: 'LEADER', variant: 'leader' }}
  onClick={select} onSolo={enterSolo} />

<CellCard nick="persona-lax-01" status="loading" progress={63} geoCC="US" city="Los Angeles" exitIp="198.51.100.55" />
<CellCard nick="persona-par-01" status="idle" geoCC="FR" city="Paris" />
<CellCard nick="persona-syd-01" status="dead" geoCC="AU" city="Sydney" />
```

**Border carries the state signal** — live/idle use the neutral border, loading/dead/crashed tint the border to the status color, and `selected` overrides to accent + glow ring. The page area renders three ways: striped page-preview placeholder (live), spinner + shimmer + "loading · NN%" (loading), or "idle · no session / click to launch" (idle). Lay these out in a `display:grid` with `repeat(N,1fr)` columns/rows and a 12px gap, full height. For dead/crashed error overlays and the muted MUTE chip the real app adds more; this primitive covers the common live/loading/idle/selected states.
