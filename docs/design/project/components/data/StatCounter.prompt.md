One entry in the **view-bar status legend** — the inline aggregate tally on the right of the View Bar (`StatusLegend`). Not a standalone widget; a row of these spans is the legend.

```jsx
import { ParkIcon } from '../icons';

{/* The five canonical browser-status counts — always shown */}
<StatCounter color="var(--status-live)"    count={11} label="Live" />
<StatCounter color="var(--status-loading)" count={2}  label="Loading" pulse />
<StatCounter color="var(--status-idle)"    count={1}  label="Idle" />
<StatCounter color="var(--status-dead)"    count={1}  label="Dead" />
<StatCounter color="var(--status-crashed)" count={1}  label="Crashed" />

{/* App-specific — shown only when non-zero */}
<StatCounter color="var(--status-dead)" count={2} label="Proxy fail" />
<StatCounter color="var(--status-dead)" count={1} label="Leak" pulse />

{/* Trailing parked tally, after a 1px divider — icon-led, no dot */}
<StatCounter icon={<ParkIcon size={11} />} count={3} label="parked" />
```

Colored dot (or a leading Lucide icon) + monospace bold count + plain label. The legend always shows the five canonical browser-status counts (Live / Loading / Idle / Dead / Crashed); the app-specific **Proxy fail** and **Leak** entries appear only when non-zero. A leak "looks verified" but exposes the real IP, so its dot **pulses** (like Loading) to keep it from hiding behind a green-looking grid. The trailing **N parked** entry is icon-led (a leading ParkIcon, no dot) and separated by a 1px vertical divider. Lay them in a `flex` row with ~13px gaps; the count is always monospace, the label uses the UI font in secondary text.
