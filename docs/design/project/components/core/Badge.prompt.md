The status / role / type **badge pattern** — compact caps chips for cell states, mirror
roles, and warnings inside cell card headers, table rows, and the inspector.

"Badge" is not a standalone primitive: it is realized with the **`Pill`** primitive
(soft / outline / solid) carrying a status `color`. The examples below use the thin `Badge`
wrapper, but each is equivalent to a `Pill` with the mapped `variant` + `color`.

```jsx
import { MirrorLeaderIcon, PointerIcon, MuteIcon, WarningIcon } from '../icons';

{/* Lifecycle status — a soft Pill in the status color */}
<Badge status="live">LIVE</Badge>
<Badge status="loading">LOADING</Badge>
<Badge status="dead">DEAD</Badge>
<Badge status="crashed">CRASHED</Badge>

{/* Semantic roles — variant + color + default Lucide icon */}
<Badge variant="leader">LEADER</Badge>                    {/* solid accent + MirrorLeaderIcon */}
<Badge variant="sync">SYNC</Badge>                        {/* outline accent + PointerIcon */}
<Badge variant="mute">MUTE</Badge>                        {/* amber soft + MuteIcon */}
<Badge variant="warn">192.168.1.1</Badge>                 {/* solid red + WarningIcon (IP leak) */}
<Badge variant="accent-soft">SOCKS5</Badge>               {/* proxy-type chip, soft accent */}
<Badge variant="neutral">MOB</Badge>                      {/* device chip, soft neutral/gray */}
```

**Status → color** (all rendered as a `soft` Pill):

| status  | color   |
|---------|---------|
| live    | #33c46b |
| loading | #f3a52a |
| idle    | #7b8694 |
| dead    | #ff5a52 |
| crashed | #cf5ce8 |

**Roles** map to Pill props: `leader` (solid accent, `MirrorLeaderIcon`), `sync` (outline
accent, `PointerIcon` follower), `mute` (amber soft, `MuteIcon`), `warn` (solid red,
`WarningIcon`, IP-leak), `accent-soft` (proxy-type chip), `neutral` (device chip, gray).

Icons are Lucide elements (~11–12px), not glyph characters. Roles supply a default icon; pass
`icon={<... />}` to override or `icon={null}` to omit.
