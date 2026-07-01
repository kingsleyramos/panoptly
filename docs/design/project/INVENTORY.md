# Panoptly — Design Inventory (source-of-truth checklist)

> Exhaustive, **code-cited** list of everything the shipped app contains, so documentation completeness is
> provable and nothing is invented. Built from a read-only audit of `src/renderer/`. Every row cites a file.
> This is the **build checklist** for `ui_kits/library` (primitives), `ui_kits/patterns` (bespoke), and
> `ui_kits/surfaces` (states). `[ ]` = page not built yet · `[x]` = built.

Legend for sizes: a component either has a **size prop** (listed) or is **single-size** (the px is the fixed
value from CSS). Only **Button** and **IconButton** have size variants.

---

## 1. Primitives — `src/renderer/src/ui/` (23) · `ui/index.ts`

| # | Component | Props (key) | Variants | Sizes | States (implemented) | Icons | Cite |
|---|---|---|---|---|---|---|---|
| 1 | **Button** `[ ]` | variant, size, iconLeft/Right, …btn attrs | default · primary · subtle · danger | **sm 26 · md 30** | hover · focus-visible (2px accent) · disabled (.45) | render-prop | `Button.tsx`, `controls.css:4-69` |
| 2 | **IconButton** `[ ]` | aria-label*, size, variant, active, danger | subtle · primary · bordered (+active/danger bool) | **sm 26 · md 30** | hover · focus-visible · active (accent-soft) · danger · disabled (.4) | children | `IconButton.tsx`, `controls.css:70-266` |
| 3 | **Pill** `[ ]` | variant, color, children | solid · outline · soft | single **18px / 10.5** | none (static) | — | `Pill.tsx`, `controls.css:114-140` |
| 4 | **SectionLabel** `[ ]` | children | — | single **9.5px/700** | none | — | `sectionlabel.css` |
| 5 | **KeyValueRow** `[ ]` | label, value, children | — | single **12.5px** | none | — | `keyvaluerow.css` |
| 6 | **FilterChip** `[ ]` | children, onClick, active, muted, title | — (button if onClick else span) | single **24px** | active (accent) · muted · hover/focus (if button) | — | `filterchip.css` |
| 7 | **KeyHint** `[ ]` | keys, children | — | single **kbd 16 / 11** | none | — | `keyhint.css` |
| 8 | **Dot** `[ ]` | color, size(px), pulse | — | **size prop** (default 7) | pulse (pan-pulse 1.6s) | — | `Dot.tsx`, `controls.css:141-152` |
| 9 | **Spinner** `[ ]` | size(px), aria-label | — | **size prop** (default 14) | spin (0.6s) | — | `Spinner.tsx`, `controls.css:154-169` |
| 10 | **ProgressMeter** `[ ]` | value*, display, label, color, novisual | — | single **3px track** | auto-color <60 green / 60-85 amber / >85 red; novisual | — | `ProgressMeter.tsx`, `controls.css:171-203` |
| 11 | **SegmentedControl** `[ ]` | value, onValueChange, options, aria-label | — | single **26px (item 20)** | selected (accent-strong) · hover · focus-visible | — | `SegmentedControl.tsx`, `controls.css:205-241` |
| 12 | **Input** `[ ]` | mono, invalid, …input attrs | — | single **30px** | focus (accent border) · invalid (red) · disabled (.5) | — | `Input.tsx`, `forms.css:5-27` |
| 13 | **Textarea** `[ ]` | mono, invalid | — | single **min 72px** | focus · invalid | — | `Textarea.tsx`, `forms.css:29-54` |
| 14 | **Select** `[ ]` | value, onValueChange, options, placeholder, disabled | — | single **trigger 30 / item 28** | focus-visible · item highlighted · disabled | Chevron­Down 15, Check 14 | `Select.tsx`, `forms.css:56-112` |
| 15 | **Switch** (Toggle) `[ ]` | checked, onCheckedChange, disabled, id | — | single **44×24, thumb 20** | checked (accent-strong) · focus-visible · disabled | — | `Switch.tsx`, `forms.css:114-145` |
| 16 | **Slider** `[ ]` | value, onValueChange, min/max/step, disabled | — | single **track 4 / thumb 14** | focus-visible · disabled | — | `Slider.tsx`, `forms.css:147-182` |
| 17 | **Checkbox** `[ ]` | checked(bool\|'indeterminate'), onCheckedChange, disabled, id | — | single **16×16** | checked · indeterminate · focus-visible · disabled | Check 12 (sw3), Minus 12 | `Checkbox.tsx`, `forms.css:184-209` |
| 18 | **RadioGroup** `[ ]` | value, onValueChange, options, aria-label | — | single **16 / dot 8** | checked (accent border+dot) · focus-visible | — | `RadioGroup.tsx`, `forms.css:211-255` |
| 19 | **Tooltip** `[ ]` | content, children, side, align | — | single **max-w 260** | show (contentIn .1s) | — | `Tooltip.tsx`, `overlays.css:18-33` |
| 20 | **Popover** `[ ]` | trigger, open, onOpenChange, side, align | — | single **min-w 200** | open (.12s) · hides native cells | — | `Popover.tsx`, `overlays.css:35-46` |
| 21 | **Menu** `[ ]` | (Radix) Trigger/Content/Item/CheckboxItem/RadioItem/Separator/Label; item `danger`, `shortcut` | — | single **content min-w 184 / item 30** | item highlighted · disabled · danger | Check 14, Circle 7 | `Menu.tsx`, `overlays.css:48-113` |
| 22 | **Dialog** (Modal) `[ ]` | open, onOpenChange, title*, description, footer, width(520) | — | **width prop** (default 520, clamped) | overlay+content .12s, 2px blur backdrop | Close 16 | `Dialog.tsx`, `overlays.css:115-174` |
| 23 | **Tabs** `[ ]` | (Radix) Root/List/Trigger/Content | — | single **trigger 34** | active (accent underline) · hover · focus-visible | — | `Tabs.tsx`, `overlays.css:176-207` |

Composed/notable: **FilterChip** is button-or-span by `onClick`; **Menu**/**Tabs**/**Dialog** are Radix
composite APIs; **Tooltip** self-provides its provider. **Tabs is defined but not rendered in any shipped
surface** (documented as a primitive; note it's unused in-app).

---

## 2. Bespoke patterns (local CSS, not `ui/`) — → `ui_kits/patterns/`

### 2a. Badge family `[ ]` — 10 distinct classes (NOT `Pill` sizes)
| Class | Font · pad · radius | Colors | Labels | Cite |
|---|---|---|---|---|
| `.pill` (primitive) | 600 10.5 · 0 7 · full | solid/outline/soft | status/role/type/DANGER | `controls.css:115` |
| `.table-view__pill` | 600 10.5 · 0 7 · 5px | dynamic (proxy status) | VERIFIED/LEAK/DOWN/CHECKING/DIRECT | `tableview.css:243` |
| `.table-view__result-badge` | 700 9.5 mono · 2 6 · sm | canvas bg, colored code | HTTP status code | `tableview.css:234` |
| `.import-sheet__stat` (--ok/warn/bad/neutral) | 700 9 mono · 2 6 · 5px | status-tinted | ready/live/slow/invalid/… | `import.css:323` |
| `.cell-chrome__role` (--leader/--sync) | 700 8.5 mono · 1 6 · full | accent-strong / accent-line | LEADER / SYNC | `cellchrome.css:73` |
| `.cell-tile__leader-pill` | 600 10 · 1 6 · full | accent-strong | LEADER (floating) | `celltile.css:300` |
| `.cell-chrome__leak--loud` | 700 8 mono · 1 5 · 3px | #ff5a52 bg, white, pulse | ⚠ + real IP | `cellchrome.css:50` |
| `.cell-chrome__leak--quiet` | 600 8 mono · 1 5 · 3px | amber outline | real IP | `cellchrome.css:62` |
| `.cell-tile__badge` (+`--mute`) | 600 9.5 · 2 4 · 4px | faint / amber(mute) | DSK · MOB · MUTE | `celltile.css:68` |
| `.search__badge` | 700 8.5 · 2 6 · 4px | page bg, dim | matched field name | `appshell.css:202` |
| `.scope-chip` (+`__clear`) | 600 11 mono · h22 · full | accent-soft, accent-line | ⌕ N of M + clear | `appshell.css:287` |
| `.import-sheet__grid-chip` | 700 12.5 mono | accent | R×C | `import.css:47` |

### 2b. Cell chrome strip `[ ]` — `CellChrome.tsx`, `cellchrome.css:3-138`
28px row, `--cellhead` bg, bottom border. Dot (7px, pulse live/loading, glow except idle) **or** ⏸ park
glyph · mono name 10.5/600 · role badge · leak badge · spacer · action row (20px icons `--faint`→`--text`;
mute→amber active; park hover accent; close hover red; reload disabled if crashed). `--chrome-alert` red tint.

### 2c. Cell footer `[ ]` — `celltile.css:4-133`
`--cellhead` bg, top border. Geo split (bold CC + faint city) or unified (Verifying…/Parked/Proxy down) ·
spacer · MUTE badge · exit IP button (mono, hover accent; `--real` amber when no proxy) · DSK/MOB badge.
`--footer-alert` red tint on enforced leak.

### 2d. Toolbar controls `[ ]` — `appshell.css`
Search box (`.search` 30px, focus-within accent + soft ring; dropdown 360px) · **EMUL pill**
(`.pill-button` 30px, `--active` accent-soft) · **Mirror pill** (`--mirror-active` solid accent-strong,
white) · window controls (mac traffic lights 12px #ff5f57/#febc2e/#28c840; Windows 44px, close hover
#e81123). Cites `appshell.css:62-508`.

### 2e. View-bar controls `[ ]` — `appshell.css`
Grid-sizing pill (`.pill-button.view-bar__control` 26px) + popover (steppers 22px, mode picker with
accent left-border + hint, direction segmented) · Columns modal (drag rows, 18px checkbox, drop shadows) ·
Status legend (`.status-legend__item` 12px: Dot + count + label; parked item has left divider). Cites
`appshell.css:530-837`.

### 2f. Mirror / parked / no-URL `[ ]` — `celltile.css:160-323`
Mirror badge (LEADER pill / Lead button, floating when chrome hidden) · parked card (host/reason/detail +
Activate/Delete) · no-URL (dashed 28px BlockedIcon + "NO URL SET" + hint).

---

## 3. Regions (layout) — → `ui_kits/regions/` `[ ]`
`App.tsx:819-1223` orchestrates: **Toolbar** (`Toolbar.tsx`) · **View Bar** (`ViewBar.tsx`) · **Left rail**
(`WorkspaceRail`, collapsible 26px) · **Cell grid** (`CellGrid`/`GridPager`, grid+split) · **Table**
(`TableView`/`FilterControl`, table+split) · **Inspector** (`Inspector` → Live/Parked/Placeholder,
collapsible 26px) · **Status bar** (`BottomStatusBar`) · **Bulk bar** (`BulkActionBar`, select mode) ·
**Split divider** · side-panel resizers.

---

## 4. Stateful surfaces & their states — → `ui_kits/surfaces/` `[ ]`

### 4a. Search dropdown `[ ]` — `SearchBox.tsx`, `searchCells.ts`
- Fields (chips): **Label · Status · Country / city · Exit IP · Proxy host · URL · Page title** (`SearchBox.tsx:12`).
- Examples: `live · US · gateway.io · 198.51` (`:13`).
- Match-badge per matched field (priority order): **label → status → geo → ip → proxy → url → title** (`:16-24`).
- States: empty/tips · results (dot+name+meta+badge, "N of M", "+N more" cap 7) · no-match.

### 4b. Proxy verification `[ ]` — `LiveView.tsx:138-144` (EXACT strings)
| State | Title | Color | Help (verbatim) |
|---|---|---|---|
| ok | **WORKING** | live | "Traffic exits through the proxy and its exit IP differs from your real IP, so your real IP stays hidden." |
| warn | **DIRECT** | loading | "No proxy on this cell, so it connects through your real network. The address below is your actual public IP, visible to every site you open in this cell. Add a proxy to mask it." |
| leak | **REAL IP EXPOSED** | dead | "This cell has a proxy configured, but its exit IP equals your real public IP, so traffic is NOT being masked. Your real IP is exposed to every site opened here." |
| bad | **DOWN** | dead | "The proxy is not responding, so this cell has no verified exit. Check the proxy details below." |
| pending | **VERIFYING…** | dim | "Checking this cell's exit IP." |

Checks — with proxy: Traffic proxied · WebRTC no leak · Geo matches proxy · Real IP hidden (`:118-126`).
Without proxy: Exit IP detected · WebRTC no leak (`:127-130`). Stale: "(last known)" suffix (`:160-162`).

### 4c. Cell kinds & crash overlays `[ ]` — `CellTile.tsx`
Kinds: live · placeholder(no-URL) · parked · empty. Crash copy: recovering "Reloading automatically (attempt
N of M)." · exhausted "Recovery failed after M attempts. Relaunch to recover." · plain "The renderer stopped
responding. Relaunch to recover." (`:180-191`).

### 4d. Emulation popover `[ ]` — `EmulationControl.tsx`
Render mode: Auto / Mobile / Desktop · Viewport: Auto (fit cell) + presets + custom · Location: Auto (match
each proxy) + list. All three also per-cell overrides in inspector (◆ mark).

### 4e. Grid sizing menu `[ ]` — `GridSizingControl.tsx`
Fit / Pages / Snap-scroll (+ hint strings) · Rows×Cols steppers (1–20/30) · Direction (Vertical/Horizontal,
non-Fit only).

### 4f. Dialogs `[ ]` — `surfaces/*.tsx`
Starter (4 cards) · Launch-from-list (pre/post-verify STATUS tones ready/live/slow/invalid/…) · Settings
(Appearance/Defaults/Launch/Privacy/Crash/Governor/Verification, deep-link) · Help · Export Results
(columns + Only-live + format radio) · Export Workspace (chip groups + Passwords DANGER + cleartext warning
+ preview) · Missing creds (per-proxy rows + cred-store-unavailable note) · Proxy edit · Reset grid · Status
legend.

### 4g. Toasts `[ ]` — `Toaster.tsx`
info 3500 · success 3500 · error 6000 · warning 5000 · loading -1 (persistent, spinner). Icon+title+desc+
action link+close; pause-on-hover.

### 4h. Modes `[ ]`
Select (picks All/Live/Dead/Crashed/Muted + bulk Reload/Mute/Verify/Park/Close + Done) · Mirror
(leader "Leading — live cells follow this one" + Stop / follower "Promote to leader" / "Start mirror from
this cell") · Solo (cell fills grid area) · View (grid/split/table).

---

## 5. Known corrections & decisions
See `review/` (visual) + `review/NEEDS-REVIEW.md`: the CellCard fabrication (fixed) + its propagation
(readme/handoff/mockups, grid-tile borders must go neutral while table-row accent bars stay), the badge
family representation, the native-body convention, and the minor flags (dead=error intentional, bulk Mute
icon, view-bar 36 vs 37).
