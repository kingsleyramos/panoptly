Use for all click-triggering actions in Panoptly. Every toolbar control, modal action, inspector button, and filter chip action is a Button. Icons are Lucide elements from the app's icon registry, passed via `iconLeft` / `iconRight`.

```jsx
import { VerifyIcon, MuteIcon, CloseIcon, ChevronDownIcon } from '../icons';

<Button variant="primary" iconRight={<ChevronDownIcon size={14} />}>Launch</Button>
<Button variant="default" iconLeft={<VerifyIcon size={14} />}>Verify all</Button>
<Button variant="subtle" iconLeft={<MuteIcon size={14} />}>Mute all</Button>
<Button variant="danger" iconLeft={<CloseIcon size={14} />}>Discard</Button>
<Button variant="primary" disabled>Disabled</Button>
```

**Variants**
- `default` — light button fill + border, primary text; toolbar controls, inspector actions
- `primary` — solid accent fill, white text; main CTA (Launch, Apply, Save)
- `subtle` — transparent, dim text that fills in on hover; de-emphasized actions (Mute all, Park)
- `danger` — transparent with red text + faint red border; destructive (Discard, Close, Clear all storage)

**Sizes**
- `sm` 26px — compact inline contexts (filter panel, parked row)
- `md` 30px — default; toolbar and dialog actions

**Icons** — pass a Lucide element to `iconLeft` and/or `iconRight` (never a glyph string). Cell/inline icons render at ~14px; toolbar icons at ~15-16px. The 6px gap between icon and label is built in.
