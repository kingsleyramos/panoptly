Icon-only action button. Every button carries a required `aria-label`, and the icon child is a Lucide element from the app's icon registry. Two main treatments: filled/bordered squares (table-row actions, inspector nav) and transparent ghosts (cell-card header actions).

```jsx
import { ReloadIcon, SoloIcon, CloseIcon, ParkIcon, MuteIcon } from '../icons';

{/* table row / inspector nav — bordered square */}
<IconButton aria-label="Reload" variant="bordered"><ReloadIcon size={14} /></IconButton>
<IconButton aria-label="Solo view" variant="bordered"><SoloIcon size={14} /></IconButton>
<IconButton aria-label="Close" variant="bordered" danger><CloseIcon size={14} /></IconButton>

{/* cell card header — subtle ghost, fills in on hover */}
<IconButton aria-label="Park"><ParkIcon size={14} /></IconButton>
<IconButton aria-label="Close"><CloseIcon size={14} /></IconButton>

{/* toggled on (e.g. muted) */}
<IconButton aria-label="Unmute" active><MuteIcon size={14} /></IconButton>
```

**Variants**
- `subtle` — default; transparent ghost that fills to the button bg + primary text on hover. Cell-card header row, where space is tight
- `primary` — solid accent fill, white icon; the leading half of a split button
- `bordered` — filled square with a border; table-row actions and inspector nav

**Boolean states**
- `active` — accent-soft fill + accent text for a toggled-on state (active mute, selected)
- `danger` — red-tinted bg/border/text for destructive close; pairs with `bordered`

**Sizes:** `sm` 26px, `md` 30px (default). Square, `--radius-control` corners.

Pass the icon as a Lucide element child (never a glyph string). Cell actions size at ~14px; toolbar controls at ~15-16px.
