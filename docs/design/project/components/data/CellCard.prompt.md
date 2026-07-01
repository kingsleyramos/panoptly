The core unit of the workspace — one browser session rendered as a grid tile (the shipped `CellTile` + `CellChrome`). A 28px header strip (glowing status dot + editable mono nick + mirror role pill + real-IP leak badge + a **Lucide** action row), a state-dependent body, and a 22px mono footer (geo + exit IP + device badge).

```jsx
import { ReloadIcon, SoloIcon, ParkIcon, CloseIcon } from '../icons';

<CellCard nick="persona-nyc-01" status="live" geoCC="US" city="New York"
  exitIp="198.51.100.42" domain="checkout.store.io"
  selected mirrorRole="leader"
  onReload={reload} onSolo={solo} onToggleMute={mute} onPark={park} onClose={close} onClick={select} />

<CellCard nick="persona-lax-01" status="loading" progress={63} geoCC="US" city="Los Angeles" exitIp="198.51.100.55" />
<CellCard nick="persona-par-01" status="idle" geoCC="FR" city="Paris" />
<CellCard nick="persona-syd-01" status="dead" geoCC="AU" city="Sydney" onReload={reload} />
<CellCard nick="persona-ber-01" status="live" leak="loud" realIp="203.0.113.9" geoCC="DE" city="Berlin" />
<CellCard nick="persona-new-01" noUrl />
```

**Border carries the state signal** — live/idle use the neutral border, loading/dead/crashed tint it to the status color, a `leak="loud"` cell (proxy configured but exit IP == real IP, enforcement on) goes red, and `selected` overrides to accent + glow ring. **Status is browser-lifecycle only** (never proxy health): `dead` and `error` render identically as a red "Error" body with a Reload link (a possible intentional duplicate — see the `status` doc). The header shows LEADER (solid accent) / SYNC (outline) mirror pills and the leak badge — loud red "⚠ real-ip" (WarningIcon) or a quiet amber real-ip. The **Lucide action row** (ReloadIcon · SoloIcon · MuteIcon/UnmuteIcon · ParkIcon · CloseIcon) shows on live cells; it's suppressed on `noUrl`/parked/crashed tiles. The body renders six ways: striped native-view placeholder (live), spinner + shimmer + "loading · NN%" (loading), a red "Error" + Reload (dead/error), "This cell crashed · auto-recovering" (crashed), "idle · no session / click to launch" (idle), and a dashed "NO URL SET" (noUrl). The footer leads with a bold country code + dim city, then a MUTE chip, the copyable exit IP, and a DSK/MOB device badge; a loud leak tints the footer red. Lay tiles out in a `display:grid` with `repeat(N,1fr)` columns/rows and a 12px gap, full height.
