# Panoptly

A QA tool that displays a configurable grid of small, fully-functional, independently-proxied web browsers in a single window. Load the same or different URLs through many proxies at once and interact with each cell by hand — full browser behavior, fully isolated per cell.

## Development

```
npm install
npm run dev
```

## Build portable Windows .exe

```
npm run build:win
```

Output: `dist/Panoptly*.exe` — standalone portable, no installer, no admin rights required.

## Proxy line formats

Paste one proxy per line in the config panel. Two formats are accepted:

- `user:pass@host:port` (@ separator)
- `host:port:user:pass` (colon-separated)
- `host:port` (unauthenticated)

Malformed lines are flagged per-row and skipped; they never fail the whole batch.

## Session files

Sessions are saved as plain JSON. Default location: the OS user data directory.

- Windows: `%APPDATA%\Panoptly\sessions\`

On load, cells return to their last state. Parked cells remain dormant — they are not auto-navigated.
