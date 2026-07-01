Pill — the capsule chip primitive (ships as `ui/Pill.tsx` + `controls.css`). A small
uppercase label with a `variant`, an optional `color`, and `children`. Used for status /
role / type chips and the EMUL / Mirror toolbar labels.

```jsx
import { WarningIcon, MirrorLeaderIcon } from '../icons';

{/* Three variants, driven by --pill-c (set from `color`) */}
<Pill variant="solid" color="var(--accent-strong, #1f6feb)">LEADER</Pill>
<Pill variant="outline" color="var(--accent, #3b9bff)">SYNC</Pill>
<Pill variant="soft">SOCKS5</Pill>

{/* A status color, soft tint */}
<Pill variant="soft" color="#33c46b">LIVE</Pill>

{/* With a leading Lucide icon element */}
<Pill variant="solid" color="var(--status-dead, #ff5a52)"><WarningIcon size={11} /> LEAK</Pill>
<Pill variant="solid" color="var(--accent-strong, #1f6feb)"><MirrorLeaderIcon size={11} /> LEADER</Pill>
```

18px tall capsule (`--radius-pill`), `0 7px` padding, 4px gap, 600 / 10.5px uppercase with
`0.04em` tracking, `nowrap`. `color` sets the `--pill-c` CSS var:

- **solid** — fill = `--pill-c` (default `--accent-strong`), white text. Pass an AA-safe
  fill since text is white.
- **outline** — `--pill-c`/`--accent` text over a 55%-alpha colored border, transparent bg.
- **soft** (default) — a 16%-alpha tint of `--pill-c`/`--accent` as bg + colored text.

Icons in `children` are Lucide elements (~11–12px), not glyph characters.

**Composition note:** the toolbar EMUL / Mirror control is *composed* from this Pill plus a
`Dot` and a `ChevronDownIcon` caret — it is not a built-in Pill mode. The primitive itself is
just variant + color + children.
