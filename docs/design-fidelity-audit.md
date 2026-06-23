# Design-Fidelity Audit — prototype vs. implementation

**Source of truth:** the Panoptly Workspace standalone prototype.
**Method:** section-by-section comparison (parallel read-only audit + author's own extraction).
**Role:** engineering audit only. Each divergence is a candidate fix; **the project owner
decides** what to change and (where the design is silent) goes back to the UX/UI design.

**Confidence key:** ✅ corroborated by direct extraction · 🔎 from sub-audit, verify before acting.
**Status key:** DIVERGE (built but differs) · MISSING (design has it, not built) · EXTRA (built, not
in design) · GAP (impl lacks the data/capability the design needs).

---

## A. Grid cells — ✅ REALIGNED (commit `cf0024f`)

Done: dot glow + pulse, leak badges (loud/quiet), session badge (PERSIST/FRESH),
minimal 5-icon header (reload/solo/mute/park/close), dropped the shield + overflow
menu + LEADER/SYNC pill + the 3px left bar + the footer device badge; new CELL_PARK IPC.
**Still deferred (noted):** persona-nick editing/persistence (nick = hostname for now),
footer geoCC/city split (geo is a combined string), exact session-badge text/colours,
and the orphaned overflow actions (clear-cookies / DevTools) with no design home.


| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Status dot **glow** | `box-shadow:0 0 7px statusGlow` + anim | flat 7px dot | MISSING | ✅ |
| Cell name | **persona nickname** `c.nick` (mono 10.5px, `-0.3px` tracking) | hostname (mono 12px) | DIVERGE / GAP | ✅ |
| **Real-IP leak badges** | `leakLoud` (red, pulsing) + `leakQuiet` (amber) showing real IP | none | MISSING | ✅ |
| Session badge | `showSessionBadge` (Fresh/Persistent) in header | none | MISSING | ✅ |
| Header actions | inline text-icons (reload/solo/mute/**park**/close), 11px, hover-colour | lucide buttons (15px) + **overflow menu** + verify-shield | DIVERGE / EXTRA | 🔎 |
| Park button | present | none (app has no manual-park IPC) | MISSING / GAP | ✅ |
| 3px left status bar | not in prototype | always-on 3px bar | EXTRA | ✅ |
| Card border / radius | 1.5px / 9px | 1px / 8px | DIVERGE | 🔎 |
| `cellOpacity` dimming | cells dim (mute/select) | none | MISSING | 🔎 |
| Footer left | geo **CC** + **city** | geo string only | DIVERGE | 🔎 |
| Footer device badge (DSK/MOB) | not present | present | EXTRA | 🔎 |
| Solo: nick / proxy in-place edit | `startSoloNickEdit` / `startSoloProxyEdit` | none | MISSING | ✅ |

## B. Bottom status bar

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Scope | **app-wide**, persistent | table-view only | DIVERGE | ✅ |
| Memory-governor status | "Gov X/Y awake" + chevron (`toggleGov`) | none | MISSING | ✅ |
| Relaunch-failed | "Relaunch N failed" button | toast only | MISSING | ✅ |
| Counts + CPU/RAM | present | present (table-only) | MATCH | ✅ |

## C. Toolbar / view bar / launch

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| **Launch flow** | owner says it differs; design uses a toolbar URL/search bar + broadcast | URL+proxies in a Launch ▾ popover (Stage 3b) | DIVERGE | 🔎 **verify** |
| Reload dropdown | `toggleReloadDrop` (reload strategies) | flat "Reload all" | MISSING | 🔎 |
| Most controls (verify/mute/emul/mirror/settings/theme/grid presets/legend/help) | — | — | MATCH | 🔎 |
| Cell-label option wording | "Both" | "IP + URL" | DIVERGE (copy) | 🔎 |

## D. Left workspace rail

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Pool geo actions | `nwEuTest`/`nwJpSg`/`openGeoPicker`/`applyGeoAll` | none | MISSING | ✅ |
| Parked multi-select | `parkedSelected` (per-row select) | bulk buttons only | DIVERGE | 🔎 |
| Workspace selector / pools / parked / cred-store | — | — | MATCH | ✅ |

## E. Right inspector

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Panel width | ~340px | 320px | DIVERGE | 🔎 |
| Header / section labels | UPPERCASE ("INSPECTOR", "LIVE PAGE") | Title case | DIVERGE (copy) | 🔎 |
| `toggleInspProxyPass` (proxy-pass toggle?) | present | not found | MISSING? | 🔎 verify |
| Sections (nav, verification + checklist, proxy, identity) | — | — | MATCH | ✅ |

## F. Table view

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Column visibility | `toggleColVis` | deferred | MISSING | ✅ |
| Selection mode | `selectBtnClick`/`exitSelect` (explicit mode) | always-on checkboxes | DIVERGE | 🔎 |
| Inline proxy/URL edit | present | read-only (edit via inspector) | MISSING | ✅ |
| Columns / sort / faceted filter / scoped bulk | — | — | MATCH | ✅ |

## G. Dialogs & onboarding — *audit interrupted; re-run pending*

Known so far: onboarding = 2×2 grid of 4 guide cards (Same URL · all cells [accent] / Import
list / Set up proxies first [RECOMMENDED] / Start blank); `firstRun` starts false → **no
auto-modal** (fixed). Settings may have a **Security section** (`toggleSec*`) not in the impl —
**verify**. Possible missing modals: **geo picker**, **grid picker**, **export-data**. Onboarding
layout diverges (impl was a 3-card form).

---

## Capability decisions (owner — RESOLVED 2026-06-23)

1. **Persona nicknames** — ✅ ADOPT (per-cell, editable, persisted) but **default the nick to the URL hostname**.
2. **Real-IP leak badges** — ✅ BUILD (red `leakLoud` / amber `leakQuiet`, from `proxyVerified.direct`/`ip`).
3. **3px left status bar** — ✅ DROP (remove bar + the `CELL_STATUS_BAR_WIDTH` left inset).
4. **Park button / session badge** — ✅ ADD the capability (manual park IPC + control; Fresh/Persistent session badge).
5. **Header actions (minimal text-icons vs buttons+overflow)** — still open; resolve when rebuilding the cell header.
6. **Launch flow** — still open; needs a focused side-by-side before changing.

## Suggested priority (owner to confirm)
1. Cells (glow, leak badges, header treatment, persona) — biggest visible gap.
2. App-wide bottom status bar (governor + relaunch-failed).
3. Launch flow reconciliation.
4. Rail geo actions · column visibility · selection mode.
5. Inspector polish (width, caps) · dialog/onboarding pass (incl. Settings security section).
