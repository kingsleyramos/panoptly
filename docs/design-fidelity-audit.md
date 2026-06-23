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

## B. Bottom status bar — ✅ REALIGNED (commit `34004e8`)

Now app-wide (28px `STATUS_BAR_HEIGHT`): Gov X/Y awake + dot, Relaunch N failed,
Fail-closed/open + WebRTC indicators, CPU/RAM + mini bar. Main insets the native
cells by the bar height; rail/grid/inspector/table offset to match.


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
| Pool geo actions | `nwEuTest`/`nwJpSg`/`openGeoPicker`/`applyGeoAll` | none | **NOT IN DESIGN BUNDLE** — minified-prototype only; the rail (handoff §6.3) is Workspace/Pools/Parked/Cred-store. The "apply geo/emulation to all cells" need is already a design-gap in `design-gap-review.md` §6.6. Not building off-design. | ✅ |
| Parked multi-select | `parkedSelected` (per-row select) | bulk buttons only | DIVERGE | 🔎 |
| Workspace selector / pools / parked / cred-store | — | — | MATCH | ✅ |

## E. Right inspector — ✅ REALIGNED (`design-refresh/07d`, commit `2dd62eb`)

Realigned to the **design bundle** (`docs/design` engineering-handoff §6.6 +
interaction-map §8 + `CollapsibleSection`), which supersedes the minified
prototype below: width **304px** (not 340 — that was the minified prototype),
five **collapsible accordion** sections with rotating ▾ chevrons + UPPERCASE
labels — **LIVE PAGE / PROXY VERIFICATION / PROXY / IDENTITY & EMULATION /
SESSION & RESOURCES** (added the new SESSION & RESOURCES: mode + CPU/RAM
meters). Header (SLOT/status/nick + nav) stays fixed above the accordions.
Still deferred (design-gap / no app capability): reload-escalation menu levels
(clear-cookies/clear-storage), geolocation "Change → geo picker" modal, the
◆ per-cell-override marks, block-images row.

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Panel width | ~340px | 320px | DIVERGE | 🔎 |
| Header / section labels | UPPERCASE ("INSPECTOR", "LIVE PAGE") | Title case | DIVERGE (copy) | 🔎 |
| Section layout | **collapsible accordion**: PROXY / PAGE / VERIFICATION / EMULATION / SESSION (`toggleSec*`) | fixed, non-collapsible sections | DIVERGE | ✅ |
| `toggleInspProxyPass` (proxy-pass reveal?) | present | not found | MISSING? | 🔎 |
| Section content (nav, verification + checklist, proxy, identity) | — | — | mostly MATCH | ✅ |

## F. Table view

| Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|
| Column visibility | `toggleColVis` | ✅ **BUILT** (`07e`): table-only "Columns ▾" view-bar popover (checkboxes per column, live show/hide + Reset), wired to the existing `columnToggles`/`onToggleColumn`/`onResetTableColumns` (handoff §7.4). Reorder not in the bundle, so dropped. | ✅ |
| Selection mode | `selectBtnClick`/`exitSelect` (explicit mode) | ✅ **BUILT** (`07g`): grid-view "▤ Select" toggle → multi-select (accent ring, no checkbox) + bulk-action bar (count, quick-picks All/Live/Dead/Crashed/Muted, Reload/Mute/Verify/Park/Close, Done). Native cells stay visible via a 50px bottom inset (`BULK_BAR_HEIGHT` + `SideInsetsArgs.bottom`). The table keeps its own always-on row checkboxes (Stage 6). | ✅ |
| Inline proxy/URL edit | present | read-only (edit via inspector) | MISSING | ✅ |
| Columns / sort / faceted filter / scoped bulk | — | — | MATCH | ✅ |

## G. Dialogs & onboarding — ✅ audited

| Dialog | Item | Prototype | Implementation | Status | Conf |
|---|---|---|---|---|---|
| Onboarding | layout | **2×2 grid**, 4 cards + subtitle "A control room for isolated browsing at scale…" | 3 vertical cards, generic subtitle | DIVERGE | ✅ |
| Onboarding | card 3 | "Set up proxies first" (green **RECOMMENDED**) → opens rail + toast | "Advanced: URLs × proxies", no badge | DIVERGE | ✅ |
| Onboarding | first launch | `firstRun:false` → no auto-modal | fixed (summon via New session) | MATCH | ✅ |
| Settings | "Security section" | **does NOT exist** — `toggleSec*` are the INSPECTOR's collapsible sections, not Settings | n/a | — | ✅ corrected |
| Settings | tab structure | design's Settings markup not extracted yet | General / Sessions & Privacy / Performance / Verification | 🔎 verify |
| Import (list) | grid-mode auto/manual + overflow expand/park | `setImportGridMode*` / `setImportOverflow*` | textarea + preview only | MISSING? | 🔎 |
| Geo picker | modal | `openGeoPicker` | location lives in the toolbar Emul popover (not a modal) | DIVERGE | 🔎 |
| Grid picker | modal | `openGridPicker` / `applyGridPreset` | presets live in the view bar (not a modal) | DIVERGE | 🔎 |
| New pool | modal | `openNewPool` / `createPool` | inline in the rail (not a modal) | DIVERGE | 🔎 |
| Export workspace / results · Missing-creds · Proxy-edit | — | — | present + migrated (Stage 7a) | MATCH | ✅ |
| Help / shortcut overlay | F1 overlay | ✅ **MIGRATED** (`07f`): HelpDialog re-skinned Fluent→ui/ Dialog + tokens (new `help.module.css`); first help-overlay visual baseline added. **Content is stale** (pre-redesign menu bar / Quick Launch / Config panel) → refresh tracked as `design-requests.md` DR-3. | ✅ |

---

## Capability decisions (owner — RESOLVED 2026-06-23)

1. **Persona nicknames** — ✅ ADOPT (per-cell, editable, persisted) but **default the nick to the URL hostname**.
2. **Real-IP leak badges** — ✅ BUILD (red `leakLoud` / amber `leakQuiet`, from `proxyVerified.direct`/`ip`).
3. **3px left status bar** — ✅ DROP (remove bar + the `CELL_STATUS_BAR_WIDTH` left inset).
4. **Park button / session badge** — ✅ ADD the capability (manual park IPC + control; Fresh/Persistent session badge).
5. **Header actions (minimal text-icons vs buttons+overflow)** — still open; resolve when rebuilding the cell header.
6. **Launch flow** — ✅ RESOLVED + built (`design-refresh/07c-launch-import-restructure`): toolbar `Launch ▾` opens the Import sheet directly (no popover); `OpenUrlListDialog` → `ImportSheet.tsx` ("Launch from list") per the `docs/design` bundle. Open sub-item: **"same URL across all cells" broadcast has no toolbar home** now (both onboarding launch cards route to the Import sheet) — decide where it lives.
7. **Verify proxies before launch (Import sheet)** — owner asked for a "Verify / Test proxies" button in the Import sheet, then **DEFERRED (2026-06-23, excluded for now)**. *No backend work needed when revisited:* `IPC.PROXIES_TEST` (`window.panoptly.testProxies(lines)` → `testProxyLine`) already returns per-line `{ ok, ip, geo, latencyMs, error }` (geo = city/region/country fetched through the proxy via the IP-echo, bounded 5-concurrent). A Verify button would call it, fill the preview's **GEO** column with the real geo, and flag dead rows, before "Launch N cells" — also resolving the Import preview's GEO `—` (currently unknown pre-launch). Per-cell nickname adoption (decision #1) is likewise planned-but-deferred, so the preview's **LABEL** is shown-not-yet-assigned.

## Suggested priority (owner to confirm)
1. ~~Cells~~ — ✅ realigned (`cf0024f`).
2. ~~App-wide bottom status bar~~ ✅ done (`34004e8`).
3. **Launch flow** reconciliation (needs a focused side-by-side).
4. ~~Onboarding modal rebuild (2×2 grid)~~ ✅ done (`ad0e691`) · **inspector collapsible sections** (PROXY/PAGE/VER/EMUL/SESSION) still open.
5. Rail geo actions · column visibility · selection-mode toggle.
6. Inspector polish (width, UPPERCASE labels) · Help-overlay migration · import grid-mode/overflow.

*(Correction: there is **no** Settings "Security section" — the `toggleSec*` handlers are the inspector's collapsible sections, verified against the prototype markup.)*
