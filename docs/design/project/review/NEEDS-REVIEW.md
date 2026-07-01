# NEEDS REVIEW — accuracy items for your call

> Working rule (per your direction): **check `src/` first; never invent.** Anything a design artifact needs
> that the code doesn't literally provide is recorded here with an explanation + a suggestion, for you to
> decide — not silently fabricated. Each item cites the source of truth.

---

## 0. Decisions made (this session) + resulting work

**Confirmed model — the cell viewport is Chrome itself.** On any load failure (404, redirect loop, timeout,
DNS, TLS, proxy, …) the cell viewport shows **Chrome's own built-in error page**. Panoptly designs **no**
error screens in the viewport. Our chrome strip / footer / inspector / table reflect the state. This matches
code (`CellTile.tsx`: failures "fall through to Chromium's native error page"). Documented in
`ui_kits/surfaces/statuses-and-errors.html` (with the full 47-entry error catalog) — basic labeled
placeholders stand in for Chrome's page.

**Confirmed decisions:**
- Native-body representation → **A** (labeled placeholder). Error viewports carry a basic error label
  (e.g. "HTTP 404", "Redirect loop") from the real catalog.
- Grid-tile borders → **neutral** (go). Table-row status accent bars stay (they're correct).
- `regions/` kit → **skip** (≈70% covered by `patterns/` + `surfaces/`).
- Error screens → **document reality only**; do NOT propose custom per-error page designs.

**New items for your call (below):** crashed underlay clarification (§F1), dead+error merge (§F2), bulk Mute
icon (§F3), stale catalog comment (§F4), and the workspace-mockup cell-body correction (§B, expanded).

---

## A. Fixed already

### A1. `ui_kits/library/cellcard.html` — cell card had invented "states"
**Was wrong:** showed status-colored card borders (green/red) and fake body content ("idle · no session",
"Error · proxy down", a striped page). **Truth (code):**
- The tile border is **always** `1px solid var(--border)` — never status-colored (`celltile.css:133`).
- A live cell's page is a **native browser view, not in the DOM** (`CellTile.tsx` render + comment
  `CellTile.tsx:206-212`). Nothing is drawn there by the component.
- Browser status shows only via the **7px header dot** color (`CellChrome.tsx:50-54`,
  `cellStatus.ts:29-37`).
- The tile has **four kinds**: live / no-URL placeholder / parked / empty (`CellTile.tsx:229-399`).
- The **only** body overlay is **crashed** ("This cell crashed" + Reload, `CellTile.tsx:294-318`). Failed
  loads fall through to **Chromium's native error page** — no DOM overlay (`CellTile.tsx:177-179`).
- Selection/relationship signals are **outlines**, not the border: hover (1px accent border), inspected
  (2px accent), mirror leader (2px solid accent), follower (2px dashed dim), leak-alert (2px red)
  (`celltile.css:238-281`).

**Now:** `cellcard.html` rewritten to show Anatomy → the four kinds → the header dot (only per-status
visual) → the crashed underlay → header badges (LEADER/SYNC/leak) → the relationship rings. Regenerated via
`gallery.build.mjs`.

---

## B. Same fabrication elsewhere — NOT yet changed (needs your call on scope)

The old design docs modeled cell cards with status-colored borders and per-status body content. The shipped
code does neither. I carried that model into these files (and into the mockup brief), so they need the same
correction. **Nuance:** a status-colored **left accent bar is correct for _table rows_**
(`statusBarColor`, `cellStatus.ts:44-58`) — so this is not a blind find/replace; grid **tiles** must go
neutral while **table rows** keep their status bar.

| File | What's wrong | Truth (cite) | Suggested fix |
|---|---|---|---|
| `readme.md` (§Cards, line ~97) | "Cell cards: border `1.5px solid <statusColor or border>`" | Always `1px solid var(--border)` (`celltile.css:133`) | "border: 1px solid --border (never status-colored); live body is a native view; status shows via the header dot." |
| `engineering-handoff.md` (§6.4, lines ~198-200) | Body states: loading "shimmer bar + spinner + loading · N%", dead "error overlay", idle "idle · no session" | No loading/dead/idle DOM body; only crashed overlay; failed loads = native page; idle = no-URL placeholder or empty (`CellTile.tsx:294,320,393` + `:177-179`) | Replace body-state list with the four tile kinds + crashed overlay + native-view note. |
| `ui_kits/workspace/index.html` | status-colored tile borders (green×2/red×5), "loading · N%", "idle · no session" | tile border neutral; no loading/idle body | Recolor tile borders to `--border`; drop the loading/idle body text; keep the striped placeholder ONLY as the live native-view stand-in (see C1). |
| `ui_kits/workspace/table-view.html` | tile-style status borders vs. row accent bars conflated; "loading · N%" | Table ROW left accent bar IS status-colored (`cellStatus.ts:44-58`); a grid tile border is not | Keep row accent bars; audit any grid-tile borders → neutral; drop "loading · N%" body. |
| `ui_kits/workspace/split-view.html` | grid pane tiles have status borders + "loading · N%" (table pane rows OK) | same as above | Grid tiles neutral; table rows keep accent bars. |
| `ui_kits/workspace/select-mode.html` | status tile borders, "idle · no session", "loading · N%" | same | Same as index.html. |
| `ui_kits/workspace/light-theme.html` | same as index.html (light) | same | Same, light values. |
| `ui_kits/workspace/no-url-cell.html` | (verify) — this one may already be correct (it documents the real no-URL tile) | `CellTile.tsx:320-339` | Audit; likely fine. |

Also update the internal brief `scratchpad/ui-facts.md` model if any further mockup work is done (it's where
the wrong body-states originated) — though it's a temp file, not committed.

---

## E. Pills / badges — the primitive is single-size; the app's badge FAMILY is not

**Truth (code):** the `Pill` primitive (`ui/Pill.tsx`) takes only `variant` (solid/outline/soft) + `color`
— **no `size` prop, no size modifier class exists in `src`.** It is one fixed size:
`height 18px · padding 0 7px · font 600 10.5px · radius-pill` (`controls.css:115-127`). So documenting Pill
sizes would be inventing them.

**However** the app renders many pill/badge-shaped elements at different sizes — these are **distinct
bespoke classes**, not `Pill`. The real, complete inventory (verbatim from CSS):

| Class | Size (font · padding · radius) | Role | Cite |
|---|---|---|---|
| `.pill` (primitive) | 600 10.5px · 0 7px · pill | status/role/type/DANGER chips (inspector, import, settings) | `controls.css:115` |
| `.table-view__pill` | 600 10.5px · 0 7px · 5px | table proxy-status (VERIFIED/LEAK/DOWN/CHECKING/DIRECT) | `tableview.css:243` |
| `.table-view__result-badge` | 700 9.5px mono · 2px 6px · sm | HTTP status-code chip | `tableview.css:234` |
| `.import-sheet__stat` | 700 9px mono · 2px 6px · 5px | import preview STATUS (ok/warn/bad) | `import.css:323` |
| `.cell-chrome__role` (LEADER/SYNC) | 700 8.5px mono · 1px 6px · pill | cell header mirror role | `cellchrome.css:73` |
| `.cell-tile__leader-pill` | 600 10px · 1px 6px · pill | floating LEADER (chrome hidden) | `celltile.css:300` |
| `.cell-chrome__leak--loud` | 700 8px mono · 1px 5px · 3px | loud real-IP leak | `cellchrome.css:50` |
| `.cell-chrome__leak--quiet` | 600 8px mono · 1px 5px · 3px | quiet real-IP | `cellchrome.css:62` |
| `.cell-tile__badge` (DSK/MOB/MUTE) | 600 9.5px · 2px 4px · 4px | cell footer device / mute | `celltile.css:68` |

**Suggestion (needs your OK — this is "creating," so noting first):** the gallery `pill.html` currently
shows the primitive's 3 variants only. To let you *see all the sizes*, add a **"Badge family"** section that
renders each of the classes above at its real size, clearly labeled as **distinct components, not Pill
sizes** (and add a one-line note to `Pill.prompt.md` / the readme that Pill itself is single-size). This is
all grounded in the CSS above — no invention. Confirm and I'll add it. (If instead you expected `Pill` to
have a size scale, that would be a **code** change, out of scope for docs — flag it and I'll note it as a
proposed component enhancement.)

---

## C. Genuine representation conventions (can't be literal — need your OK)

### C1. How to depict a live cell's native browser body
A live cell's page is an **OS-rendered native view that isn't in the DOM**, so a static HTML reference
literally cannot show it. Two honest conventions:
- **(a) Labeled placeholder** — a neutral "native browser view" panel (used in the corrected
  `cellcard.html`). Most truthful for a component spec.
- **(b) Striped-gradient placeholder** — the stand-in the workspace mockups already use; per project
  convention (`CLAUDE.md`, readme §Imagery) this represents the un-capturable native view.

**Suggestion:** keep **(b)** in the full workspace mockups (they need a page-shaped element for layout
context) and **(a)** in the component-library page. Confirm you're happy with that split.

---

## D. Recommendation

Two fabrications have now surfaced from the same root cause (trusting the old design doc over `src/`). Before
any further edits I'd like to run a **full code-grounded audit** of: (1) the remaining gallery component
specs, (2) the workspace mockups' cell/table sections, and (3) the readme/engineering-handoff cell sections
— verifying each against `src/` and listing findings **here** for your review before changing anything.

**Question for you:** want me to (i) run that audit and report back here first, or (ii) go ahead and apply
the §B corrections now (grid tiles → neutral border, remove invented bodies, keep real table row accent
bars), then audit the rest?

---

## F. Status / error items (from the viewport = Chrome decision)

### F1. Crashed is an UNDERLAY, not an overlay — RESOLVED
The DOM cell content sits *behind* the native browser view. On crash, `CellTile.tsx:206-212` hides the dead
native view (`setBodyVisible(false)`) and the DOM beneath (`CellTile.tsx:294-318`) **shows through** with the
"This cell crashed / Relaunch" message. So it's revealed underneath, not painted on top. Docs updated to say
"underlay" throughout. (Minor: the code's own comment calls it "overlay" — a wording tidy-up in `src` if
wanted; no UI impact.)

### F2. `dead` and `error` should be one status
`cellStatus.ts` maps both `dead` and `error` to red / "Error" (identical). **Docs show both** (code truth).
**Recommendation:** collapse to a single `error` in `src` (removes the only status value with no distinct
visual). Docs will follow once changed.

### F3. Bulk-bar "Mute" icon
The select-mode bulk bar's **Mute** action renders `UnmuteIcon` (speaker + waves) instead of `MuteIcon`
(crossed speaker) — almost certainly a slip. **Docs show current code**; **recommendation:** switch to
`MuteIcon` (a one-line `src` fix).

### F4. Stale comment in `loadErrorCatalog.ts`
Its header says it's "shared by main (the in-cell Chrome-style error overlay)", but nothing in `src/main/`
imports it — only `renderer/src/lib/loadErrors.ts` does (for the table label + tooltip). The custom in-cell
overlay was removed (viewport is now Chrome's native page). **Recommendation:** update the comment. Doc-only
code bug; no UI impact.

### F5. Workspace-mockup cell bodies (expands §B)
The 5 workspace mockups don't just have wrong tile *borders* — their cell *bodies* show invented text
("loading · N%", "idle · no session", "Error · proxy down"). Per the viewport = Chrome decision these must
become the **Chrome-native / live labeled placeholder** (basic label, e.g. "Chrome error page · HTTP 404"),
never a custom body. Pending the border-fix batch.
