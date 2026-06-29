# Panoptly User Guide

> The in-app guide is also available at any time via **F1** (or **Help** in the menu bar). This document is the same content in a browsable, searchable form.

---

## What is Panoptly?

A multi-browser grid tool that opens many fully isolated browser sessions in one window. Each cell has its own proxy, cookies, and session — completely separate from every other cell. Use it to test websites across many proxy exit IPs simultaneously.

---

## Quick start

1. Click **Launch** in the toolbar to open the **Launch from list** sheet. Paste your URLs and (optionally) proxies — one per line, line 1 → cell 1 — set the grid **columns × rows**, and launch them all at once.
2. Or build the grid by hand: use the **+ Add cell** on the first empty pad, then give it a URL and proxy in the right **inspector**.
3. Size the grid from the **Fit** menu in the view bar: set columns × rows and pick how overflow is handled (**Fit**, **Pages**, or **Snap-scroll**).

---

## The Toolbar

The flat toolbar across the top carries the workspace name and every app-wide action:

| Button | Action |
|--------|--------|
| **Launch** | Opens the Launch from list sheet. The chevron (▾) holds **Reset grid…** — closes every cell back to a blank grid (workspace name, settings, and parked cells are untouched). |
| **Verify all** | Re-verify every proxy. `Ctrl+Shift+E` |
| **Reload all** | Reload every live cell (chevron: hard reload / clear-cookies modes). `Ctrl+Shift+R` |
| **Mute all** | Toggle audio for every live cell at once. |
| **Mirror** (↖) | Drive one cell and have the rest follow — see [Mirror / Co-pilot](#mirror--co-pilot-mode). |
| **Emulation** | Force a mobile/desktop UA, set a Viewport, or spoof a Location — see [Rendering & Viewport](#rendering--viewport). |
| **Search** (🔍) | Filter across label, status, geo, exit IP, proxy host, URL, and page title. Press Enter to pin as a grid filter. |
| **Settings** (⚙) | Proxy verification URL, appearance/theme, restore-last-session, and more. `Ctrl+,` |

---

## Workspaces & the Left Rail

The collapsible left rail is your **WORKSPACE** home.

- **Save** (`Ctrl+S`) — re-saves the whole workspace to its file.
- **Save As…** (`Ctrl+Shift+S`) — pick what to include, then write a new file.
- **Open Workspace…** (`Ctrl+O`) — load a saved workspace by file.

**A workspace remembers everything**: cells (URLs, proxies, names, mute, per-cell emulation), the view/table layout (which view, split size, sidebar widths), and your behavioral settings. Open it on another machine and you pick up exactly where you left off. Machine-specific limits (memory governor, window size) stay local.

**Export…** writes a shareable copy and lets you tick exactly which fields travel (names, URLs, proxies, emulation, settings). Proxy **passwords stay in your OS credential store** by default; tick **Proxy passwords** to embed them in cleartext for a no-re-entry handoff (use only for files you trust).

**Parked** cells appear in the rail — see [Parked Cells](#parked-cells).

**Restore last session**: toggle in **Settings → General** to reopen your last arrangement on startup (cells return parked).

---

## Views: Grid, Split & Table

The view bar switches the main area between three views:

| View | Description |
|------|-------------|
| **Grid** | Live browser cells. Active cells pack forward — closing a middle cell shifts the rest; trailing empty pads carry the **+ Add cell** affordance. |
| **Table** | One row per cell with status, result, label, proxy, exit IP, geo, latency, and URL. Click inline to edit (Enter commits and relaunches / navigates). |
| **Split** | Table over the live grid, divided by a draggable bar. |

**Grid sizing** (the **Fit** menu):

| Mode | Behaviour |
|------|-----------|
| **Fit** (default) | Every cell on one screen; cells shrink to fit. No scrolling. |
| **Pages** | Whole cells, flip a screen at a time (`←/→`, PageUp/Down, or click the pager). |
| **Snap-scroll** | Scroll, snapping to complete rows or columns. |

Pages and Snap-scroll add a **Direction** toggle (Vertical / Horizontal).

**Grid presets**: `Ctrl+1` (1×1) · `Ctrl+2` (2×2) · `Ctrl+3` (3×4) · `Ctrl+6` (5×6).

**Select mode**: multi-select cells (in Grid or Table) for bulk actions from the bottom bar.

---

## The Inspector

The collapsible right panel shows everything about the selected cell:

- **Nav & actions**: back / forward, reload (chevron: hard reload / clear-cookies / relaunch), solo, mute, park, close.
- **Verification**: the proxy result — verified exit IP + location, or the failure reason — with a button to re-verify without relaunching.
- **Live page**: the cell's current URL as an editable field (Enter loads it) with the page title beneath. For a no-URL placeholder, setting a URL here launches it.
- **Proxy & identity**: the cell's proxy endpoint and session mode, plus per-cell overrides for **Viewport**, **Zoom**, and **Device** (an ◈-marked field overrides the global default).

---

## Per-Cell Browser Chrome

Each live cell has a compact strip at the top:

- **Status dot + name**: a colour-coded status light and the cell's label; hover the name to see its current URL.
- **Leak warning**: if a cell ends up on your real IP (no proxy), the strip flags it here.
- **Action buttons**: ↺ reload (right-click for hard reload / clear-cookies / relaunch) · ⊡ solo · 🔇 mute · ⏸ park · ✕ close (destroys the cell and its session).

---

## Rendering & Viewport

Toolbar emulation controls that apply to every live cell:

| Control | Effect |
|---------|--------|
| **Mobile / Desktop** | Force a mobile or desktop user-agent (and, for Mobile, device metrics). |
| **Viewport** (`Auto` / `1440` / custom) | Render the page at a target width and scale to fit the cell. `Auto` uses the cell's own width. |
| **Location** | Spoof every cell's browser geolocation + locale (`Accept-Language`) to a chosen city. Note: this is the browser signal only; IP-based geo follows the proxy exit IP. |
| **Per-cell override** | The inspector overrides the global viewport, zoom, or device for just one cell. |

---

## Mirror / Co-pilot mode

Toggle **Mirror** (↖) in the toolbar (needs at least two live cells) to drive one cell and have the rest follow.

- **Leader & followers**: the leader has a solid ring + LEADER pill; followers have a dashed ring. Click **Take lead** on a follower (or click into it) to take the wheel.
- **Live cursor**: your pointer over the leader appears as a gliding ghost cursor in every follower, smoothed and mapped to each cell's own size.
- **Live scroll**: scrolling the leader scrolls every follower in sync, eased per-cell.
- **Click mirroring**: clicking the leader clicks the **same element** in every follower (matched by selector, not pixel), delivered as a trusted event.
- **Typing mirroring**: typing into a field on the leader types the same text into the matching field in every follower.
- **Nav broadcast**: Back / Forward and Reload hit every cell at once.
- Followers are **input-locked** while mirroring — a click just promotes them to leader. Mirror copies **actions, not sessions**; each cell keeps its own session and proxy.

---

## Proxy Formats

Paste proxies one per line. Several forms are accepted:

```
user:pass@host:port           # @ separator (recommended)
host:port:user:pass           # colon-separated
host:port                     # unauthenticated
socks5://user:pass@host:port  # SOCKS5 (remote DNS — no DNS leak)
https://host:port             # HTTPS proxy
http://host:8080              # explicit HTTP (same as no prefix)
```

Invalid lines are flagged per-row and skipped — they never fail the whole batch. Lines starting with `#` or `//` are treated as comments.

---

## Proxy Verification

When a cell launches, Panoptly fetches the **Proxy verification URL** (default `https://ipapi.co/json/`) through that cell's own proxy session to confirm the proxy works and reveal its exit IP and location. Results appear in the cell chrome, the inspector, and the Table's Status / Exit IP columns.

- Use **Verify all** in the toolbar (`Ctrl+Shift+E`) to re-run every cell.
- Panoptly is **fail-closed by default**: a cell whose valid proxy can't be reached does not silently fall back to a direct connection.

---

## Credential Store

Proxies that need a username + password are handled securely. The password is pulled out of the line and kept in your **OS credential store** (Windows DPAPI, macOS Keychain, or Linux libsecret) — encrypted at rest and never exposed to the page or the renderer.

- **Saved files are share-safe by default**: workspaces, proxy pools, and exports record only the proxy endpoint (`host:port:user`), never the password.
- **Auto re-attach**: when a cell launches or a workspace is restored, the password is re-hydrated from the store automatically — you never re-enter it.
- **No backend? Fail safe**: if the OS has no encryption backend, passwords are held in memory for the session only and never written. **Settings → Credential store** shows whether the secure backend is active.

---

## Parked Cells

**Parking** a cell suspends it and sets it aside in the rail's **Parked** section — its session is preserved but the browser window is released. Park a cell with the ⏸ button in its chrome, its inspector, or its Table row. **Restore** it from the rail back into an empty slot, or **Destroy** it to discard the session entirely.

**Solo** (⊡) temporarily expands one cell to fill the grid area without parking the rest.

---

## Settings Reference

| Setting | Default | Notes |
|---------|---------|-------|
| **IP Echo URL** | `https://ipapi.co/json/` | Endpoint used for proxy verification. Supports ipapi.co and ip-api.com shapes. |
| **Cell density** | Cozy | Controls chrome + footer heights per cell. |
| **Cell label mode** | Number | What the default name shows when no label is set. |
| **Crash recovery retries** | 3 | Auto-reload attempts before the crash overlay shows "Recovery failed". |
| **Proxy enforcement** | Off | When on, cells on the real IP (no proxy) get a loud red leak indicator. |
| **Allow direct fallback** ⚠ | Off | DANGER: if on, a valid proxy that can't connect falls back to a direct (real IP) connection. Off = fail-closed. |
| **Restore last session** | Off | Reopens your last arrangement on startup (cells restore as parked). |
| **Theme** | System | Light / Dark / System. |
| **Memory governor** | — | Auto-parks cells when RAM exceeds a threshold. Machine-specific; not saved in workspace files. |
| **Launch concurrency** | 4 | How many cells launch simultaneously in a batch. |
| **Launch delay** | 300 ms | Spacing between concurrent launches in a staggered batch. |

---

## Keyboard Shortcuts

| Scope | Shortcut | Action |
|-------|----------|--------|
| Workspace | `Ctrl+S` | Save |
| Workspace | `Ctrl+Shift+S` | Save As… |
| Workspace | `Ctrl+O` | Open Workspace… |
| Cells | `Ctrl+Shift+E` | Verify all |
| Cells | `Ctrl+Shift+R` | Reload all |
| Cells | `Ctrl+Shift+F5` | Hard reload all |
| Cells | `Ctrl+Shift+I` | Copy exit IPs |
| Grid presets | `Ctrl+1` | 1×1 |
| Grid presets | `Ctrl+2` | 2×2 |
| Grid presets | `Ctrl+3` | 3×4 |
| Grid presets | `Ctrl+6` | 5×6 |
| Add cells | `Ctrl+Enter` | Add one cell |
| Add cells | `Ctrl+Shift+Enter` | Add a whole row |
| App | `Ctrl+,` | Settings |
| App | `F1` | User guide (this document / in-app dialog) |
| App | `Esc` | Close a dialog |

---

*Built with Electron + React. For architecture and contributing details, see [`ARCHITECTURE.md`](../ARCHITECTURE.md) and [`CONTRIBUTING.md`](../CONTRIBUTING.md).*
