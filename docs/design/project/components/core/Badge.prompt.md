Compact label chips for status, mirror roles, and warnings inside cell card headers, table rows, and the inspector.

```jsx
<Badge status="live">LIVE</Badge>
<Badge status="loading">LOADING</Badge>
<Badge status="dead" pulse>DEAD</Badge>
<Badge status="crashed">CRASHED</Badge>
<Badge variant="leader">LEADER</Badge>
<Badge variant="sync">SYNC</Badge>
<Badge variant="mute">MUTE</Badge>
<Badge variant="warn" pulse>⚠ 192.168.1.1</Badge>
<Badge variant="accent-soft">SOCKS5</Badge>
<Badge variant="neutral">MOB</Badge>
```

**Status badges** (`status` prop) always render ALLCAPS content and inherit color from the cell lifecycle state.

**Variant badges**: `leader` (mirror leader, blue fill), `sync` (mirror follower, blue outline), `mute` (amber, "MUTE"), `warn` (red fill, IP leak warning with `pulse`), `accent-soft` (proxy type chip), `neutral` (device badge, gray bordered).

Use `pulse` on `warn` and critical `dead` badges to draw operator attention urgently.
