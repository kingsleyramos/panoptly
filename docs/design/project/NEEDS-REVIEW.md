# NEEDS REVIEW — accuracy items for your call

> Working rule (per your direction): **check `src/` first; never invent.** Anything a design artifact needs
> that the code doesn't literally provide is recorded here with an explanation + a suggestion, for you to
> decide — not silently fabricated. Each item cites the source of truth.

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
visual) → the crashed overlay → header badges (LEADER/SYNC/leak) → the relationship rings. Regenerated via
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
