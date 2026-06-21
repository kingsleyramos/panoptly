# Panoptly — Round 2 UX findings (merged)

Merge of all **7** independent UX passes in [ux-passes/](ux-passes/) — 6 Claude runs + 1 Codex run:

| key | file |
|---|---|
| P1 | `ux-pass-claude-20260621-012308.md` |
| P2 | `ux-pass-claude-20260621-012520.md` |
| P3 | `ux-pass-claude-20260621-012748.md` |
| P4 | `ux-pass-claude-20260621-012757-k9d2.md` |
| P5 | `ux-pass-claude-20260621-012825-23b3.md` |
| P6 | `ux-pass-claude-20260621-0129-iqqu.md` |
| P7 | `ux-pass-codex-20260621-013635.md` |

**Method.** One entry per underlying issue (the same problem described differently is merged).
`Agree N/7` = how many independent passes raised it. `Severity` is reconciled across passes;
where they disagreed the range is shown and the call is noted in **Flags for review**. Ranked
**severity, then agreement**. Flags: 🔸 lone-wolf (only one pass) · ⚠️ severity disagreement ·
⚔️ contested (≥1 pass explicitly culled it as defensible) · 🔬 needs-live-verification.

---

## Ranked findings

### MAJOR

| # | Issue | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|
| 1 | **Overlapping workspace persistence** — Save Workspace (file) + Workspaces ▸ Save current as… (named) + Export/Share Workspace + a second "Export" all compete in one File menu; user can't predict outcomes. | 6/7 (P2 P3 P4 P5 P6 P7) | Major (major–minor) | Consistency N4; conceptual model; least astonishment | Med | One model: named **Workspaces** (Save/Open/Save As) vs a single **Share/Export to file…**; rename the stray data "Export". (Structural fix is the IA pass's call — flagged here for the interaction harm.) | ⚠️ |
| 2 | **Primary Launch vanishes when Advanced opens** — relocates one row down into the panel and is renamed "Launch / Navigate All"; destroys the muscle-memory target and creates a hidden mode. | 5/7 (P2 P4 P5 P7 major; P6 minor) | Major (major–minor) | Disable-don't-hide; spatial stability; recognition>recall N6; hidden mode (Tesler); N4 | Low–Med | Keep an enabled **Launch** in its fixed launch-bar slot in every state; the panel button is a secondary duplicate, one label. | ⚠️ |
| 3 | **Top-bar global controls are unlabeled icon-only glyphs** (mirror ▷, device phone/monitor, verify-all ✓, reload-all ↻) jammed beside the window buttons; **Mirror has no non-icon / menu entry point.** | 5/7 (P2 P3 P5 P6 major; P4 minor) | Major (major–minor) | Recognition>recall N6; affordances/signifiers; N4; discoverability | Low–Med | Label/group the device-verify-reload cluster (labeled segmented "Viewport: Auto/Phone/Desktop"; labeled "Verify all"/"Reload all"); give Mirror a label + a **View ▸ Mirror mode** fallback; separate app-action icons from OS window controls; raise inactive-icon contrast in light. | ⚠️ |
| 4 | **Crashed cells get no headline/toolbar count** — only "proxy-dead" is summarized, so a crash in a 20–30-cell batch is invisible at a glance. | 4/7 (P4 P5 major; P3 P6 medium) | Major (major–medium) | Visibility of status N1; consistency N4 | Small–Med | Add a danger-tinted "**N crashed**" badge beside proxy-dead, tooltipped + click-to-locate; give crashed chrome a "Crashed" text label. | — |
| 5 | **Dead-proxy recovery isn't actionable in place** — relaunch is buried in the reload-split / overflow menu, and there's no way to **edit a cell's proxy** from the grid; an auth fix forces a trip to the Advanced table. | 3/7 (P1 P5 P7) | Major | N9 diagnose/recover; N7 flexibility; affordances/feedback | Med | Inline **Relaunch + Re-verify + Edit proxy…** on the failed cell and matching table row; keep advanced reload variants in the menu. | — |
| 6 | **StarterDialog's primary "Same URL across tabs" on-ramp exposes no proxy entry** — a proxy-armed cold user can launch direct (real-IP) traffic before discovering Proxies. | 2/7 (P1 P7) | Major | Conceptual model; discoverability; N6 | Med | Add a "Use proxies"/proxy textarea to the primary card; make direct-vs-proxied explicit before launch. | — |
| 7 | **Proxy-pool export has no credential boundary** — `.txt`/`.csv` export downloads immediately with no redaction/warning, unlike the honest workspace export; authenticated proxy lines leave the machine. | 2/7 (P1 P7) | Major | N5 error prevention; dark-pattern/hidden-cost; user control | Small–Med | Default to redacted endpoints ("Export endpoints only"); if credentials present, confirm with **Include passwords** default-off. | — |
| 8 | **Invalid/unparseable proxy → cell still reads "live"** — possible silent **real-IP leak**: a green "live" dot beside a red "Invalid format" proxy; the one thing a proxy tool must never get wrong. | 1/7 (P6) | Major | N1 visibility; N5 error prevention; least astonishment | Med | A cell with an unresolved proxy must not present as ordinary-live: hard-block navigation, or render an unmistakable "**UNPROTECTED · direct IP**" danger state + toolbar tag. | 🔸 🔬 |
| 9 | **One unit, many names** — tab / cell / slot / browser / "live", sometimes within one surface; "tabs" imports the wrong (single-window) mental model. | 3/7 (P3 P5 major; P6 minor) | Major (major–minor) | Match real world N2; consistency N4; conceptual model | Med | Standardize on "**cell**"; drop "tabs"; reserve "slot" for an empty position. (Primarily an IA-microcopy concern — see that doc.) | ⚠️ |
| 10 | **Dense-grid chrome drops the URL, showing only the exit IP** — at ≥3×4, where each cell may hold a different site and bodies are blank, you can't tell which site a cell holds. | 2/7 (P4 major; P6 medium) | Major (major–medium) | Recognition>recall N6; visibility N1 | Med | Keep favicon+host legible at every density (truncate the IP/geo first), or **View ▸ Cell label: URL / Exit IP / Both**. | ⚠️ 🔬 |
| 11 | **Editing a live cell's proxy/URL is a silent pending state** (table value ≠ running value) with no "relaunch to apply" cue; the Proxy Status column conflates live health with unsaved-edit validation. | 2/7 (P4 major; P5 minor) | Medium (major–minor) | Feedback/visibility N1; least astonishment | Med | Mark edited live rows "**pending — relaunch to apply**" + inline relaunch; separate edit-validity from live health. | ⚠️ 🔬 |

### MEDIUM

| # | Issue | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|
| 12 | **Crashed cell shows misleading "still-OK" signals** — a live-looking Reload that can't recover it, plus a **stale green verified IP badge**. | 4/7 (P3 medium; P2 P4 minor; P6 part) | Medium (medium–minor) | Disable-don't-mislead; N1; least astonishment | Small | Disable/grey Reload on crashed cells (tooltip "Crashed — use Relaunch"); demote the IP badge to "last verified"/neutral. | 🔬 |
| 13 | **Cookie persistence split across two Settings tabs** — General "Fresh session mode" vs Privacy "Clear cookies on every launch" overlap; precedence unstated; contradictory combinations possible. | 3/7 (P3 medium; P4 P6 minor) | Medium (medium–minor) | Conceptual model; consistency N4 | Med | Co-locate in one "Session" group; state precedence / make clear-cookies a sub-option of mode. | ⚔️ 🔬 |
| 14 | **Two proxy-entry surfaces, different pairing rules** — launch-bar "Quick proxies" ("a single proxy applies to all") vs Advanced import ("Line 1 → cell 1"); overlapping pool bars; unclear which wins. | 3/7 (P2 major; P3 medium; P5 minor) | Medium (major–minor) | Consistency N4; conceptual model; least astonishment | Med | One source of truth; identical helper copy, or explicit scope labels ("apply to all" vs "map 1→N"). | ⚠️ ⚔️ 🔬 |
| 15 | **Batch/all-scope actions ignore the active table filter** — at "0 of 12 slots" the Mute/Verify/Reload/Close-All stay enabled and target all hidden cells (Confirm Close shows the *all* count). | 2/7 (P3 medium; P1 minor) | Medium (medium–minor) | Least astonishment; N5; visibility | Med | Scope batch actions to the filter and reflect it in the label ("Close 3 filtered" / "Close All 12"); disable row-scoped actions at zero results. | ⚠️ 🔬 |

### MINOR

| # | Issue | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|
| 16 | **Destructive-action protection is uneven** — parked "Destroy" (discards a preserved session) and per-cell close are one-click with no confirm, while Close All gets a two-click arm; Destroy sits right beside Remount. | 6/7 (P1 major; P6 medium; P2 P3 P4 P5 minor) | Minor (major–minor) | Error prevention N5; consistency N4; reversibility | Small | Arm-to-confirm or undo toast on Destroy; visually separate it from Remount; confirm before a restore replaces a live session. | ⚠️ |
| 17 | **Grid-preset shortcut column mixes real accelerators with redundant dimension echoes** ("1×2","2×2"…) and Ctrl+N maps irregularly. | 5/7 (P2 P3 P4 P5 P6) | Minor | Consistency N4; mapping (Norman) | Small | Show only true accelerators (blank otherwise); make Ctrl+N predictable or omit. | — |
| 18 | **StarterDialog "no proxy needed" tag on only one card** implies the other on-ramps require a proxy (contradicts "proxies optional"). | 3/7 (P4 P5 P6) | Minor | Consistency N4; least astonishment | Small | Drop the per-card tag, or apply "proxy optional" uniformly. | — |
| 19 | **Mirror "Lead" (action) vs "LEADER" (status) differ by one letter** — the pill reads as a label, not a button, under glance-speed scanning. | 3/7 (P1 P6 minor; P5 polish) | Minor (minor–polish) | Recognition N6; affordance vs status signifier | Small | Action verb "**Make leader**"/"Take lead"; keep **LEADER** as status-only. | — |
| 20 | **No bulk actions in the parked drawer** — 8–30 parked cells must be Remounted/Destroyed one row at a time; no select-all/multi-select. | 3/7 (P4 major; P2 P5 minor) | Minor (major–minor) | Flexibility & efficiency N7 | Med | Drawer-header **Remount all / Destroy all** + row multi-select. | ⚠️ |
| 21 | **Global device/location/throttle scope is ambiguous** vs per-cell viewport/zoom overrides — does the global toggle retro-apply or only seed new launches? | 2/7 (P5 P6) | Minor | Mapping/conceptual model; visibility | Med | Label the global cluster's scope ("New-cell default"); show per-cell overrides as visibly distinct. | — |
| 22 | **Advanced/table never teaches the proxy credential syntax** — popover shows `user:pass@host:port` but the table placeholder is `host:port…`; import errors say "invalid format" with no expected pattern. | 2/7 (P3 medium; P4 minor) | Minor (medium–minor) | Consistency N4; discoverability; N9 | Small | Reuse the `user:pass@host:port` hint in the table/popover; per-line error reason + example. | ⚠️ |
| 23 | **Naming a workspace/pool happens in a transient menu/popover** with an editable field that can be dismissed mid-type by a stray click. | 2/7 (P7 major; P6 minor) | Minor (major–minor) | Efficiency N7; error prevention; N3 | Med | Move naming/save into a stable dialog/drawer/side panel. | ⚠️ 🔬 |
| 24 | **Creds dialog: no reveal toggle, and never says where saved passwords go** (the OS credential store). | 2/7 (P6 + P3 dark-pattern note) | Minor | Feedback/visibility N1; trust | Small | Per-field show/hide + one line: "Stored in your OS credential store, never in the workspace file." | — |
| 25 | **Ambiguous status counts** — terse "10 ok" shorthand and "12 live" (reads as "12 working" when some are proxy-dead). | 2/7 (P7 minor; P5 polish) | Minor (minor–polish) | Visibility N1; match real world | Small | Labeled counts ("10 valid proxies", "12 loaded"); keep a compact icon after the label, not as the only carrier. | — |
| 26 | **Throttle "inactive" is undefined for an all-visible grid**, and no cell shows it's currently throttled. | 1/7 (P5) | Minor | Conceptual model/mapping; status N1 | Med | Define "inactive" in the tooltip (off-screen/unfocused) + a subtle per-cell throttled indicator. | 🔸 |
| 27 | **Expanded/solo cell exits only via the overflow menu** — no visible collapse affordance (Esc unverified). | 1/7 (P5) | Minor | User control N3; discoverability; least astonishment | Small | Add a visible collapse button to the expanded cell's chrome and bind Esc. | 🔸 🔬 |
| 28 | **Surprising dedup count** — 2 entered lines → "Save 1"; launch bar reads "2 proxies" while the saved pool reads "1". | 1/7 (P4) | Minor | Feedback; least astonishment | Small | Show "2 lines · 1 unique"; reconcile line-count vs unique-count across surfaces. | 🔸 ⚔️ |

### POLISH

| # | Issue | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|
| 29 | **Export downloads immediately, no destination chooser or success feedback** — user can't choose where, or see where it landed. | 2/7 (P5 major; P4 polish) | Polish (major–polish) | Visibility N1; user control N3 | Small | Save dialog, or a success toast with the path + "Show in folder." | ⚠️ |
| 30 | **Mirror mode reflows the toolbar** — broadcast ←/→ insert between existing controls, shoving the device cluster right; the per-cell close drops off the strip (survives only in ⋯). | 2/7 (P4 minor; P2 polish) | Polish (minor–polish) | Spatial stability; disable>hide | Small–Med | Reserve disabled slots for broadcast controls; keep per-cell close visible in Mirror. | — |
| 31 | **Actionable text styled as labels** — "Start blank" and "Reset to default" read as captions, not controls; onboarding lacks a visible dismiss (X). | 2/7 (P5 minor; P2 polish) | Polish (minor–polish) | Affordance/signifiers; user control N3 | Small | Render as secondary/link buttons; add an X + Esc to the dialog. | — |
| 32 | **Twin green check/shield glyphs flank the IP badge** — verified-status check vs re-verify-action shield share a glyph language. | 2/7 (P5 minor; P2 polish) | Polish (minor–polish) | Signifiers; recognition | Small | Give re-verify a distinct (refresh-on-shield) glyph; keep the verified check as status-only. | — |
| 33 | **Light theme leaves the top menu/status bar dark** while the rest switches. | 1/7 (P2) | Polish | Consistency N4 | Med | Confirm intent; theme the bar, or treat it as deliberate fixed brand chrome. | 🔸 |
| 34 | **Dim cell-chrome control icons in dark theme** (back/fwd/reload grey-on-near-black). | 1/7 (P6) | Polish | Non-text contrast (WCAG); visibility | Small | Raise idle icon contrast to ~3:1, or brighten on cell-hover. (See UI doc for measured contrast findings.) | 🔸 🔬 |
| 35 | **Inconsistent modal scrim** — Settings/Starter barely dim the app; MissingCreds dims heavily. | 1/7 (P4) | Polish | Consistency N4; focus | Small | One scrim token for all dialogs. | 🔸 |
| 36 | **"Save Workspace" has no ellipsis** though it opens a save dialog (and "Open Workspace…" does). | 1/7 (P3) | Polish | Consistency N4 | Small | "Save Workspace…". (See IA doc.) | 🔸 |
| 37 | **Slot vs partition off-by-one** in the parked drawer (Slot 3 ↔ `cell-2`). | 1/7 (P3) | Polish | Mapping (Norman) | Small | Show the slot index in the partition cell, or 1-index the label. (See IA doc re: "Partition" jargon.) | 🔸 |

---

## Flags for review

### Severity disagreements (⚠️) — reconcile
- **#2 Launch vanishes** — 4 passes Major, P6 Minor (argued "not truly hidden, replacement is nearby and more capable"). **Call:** Major — it's the brief's worked example of disable-don't-hide; the rename + relocation cost is real even if a replacement exists.
- **#3 Unlabeled top-bar cluster** — P4 rated Minor (audience is density-tolerant, tooltips exist); 4 others Major. **Call:** Major because **Mirror has no other entry point** — a headline feature rests on one unlabeled glyph.
- **#10 Dense-grid URL drop** / **#11 live-cell pending state** — major vs minor split; both carry 🔬. Resolve after a live check.
- **#16 Destructive protection** — one Major (P1), one Medium (P6), three Minor. **Call:** Minor–Medium; the gap is real but every path is either recoverable or undo-toasted in places.
- **#20 Parked bulk actions** — P4 Major (the app is *built* for 30-cell batches), others Minor. **Call:** Minor leaning Medium for the power-user lens.
- **#29 Export feedback** — P5 Major vs P4 Polish. **Call:** Minor; it's a visibility gap, sharper because exported endpoints are sensitive.

### Contested (⚔️) — raised by some, explicitly culled by others
- **"Apply to Table" enabled with 0 valid proxies** (raised P1 major, P7 major, P3 minor) was **explicitly dropped by P4, P5, P6** as a legitimate *paste-then-fix-inline* flow (the table flags each red row with a reason). Net: 3 raise / 3 cull. **Recommendation:** treat as a real-but-mild issue — keep Apply enabled but relabel to the safe scope ("Apply N valid") and gate **bulk launch** while invalid rows exist, which satisfies both camps. *(Listed here rather than as a ranked row because the cull count equals the raise count.)*
- **Bulk audio/throttle controls pop in only after launch** (raised P1 major, P7 minor) was **dropped by P4 and P6** as correct progressive disclosure (nothing to mute/throttle with 0 live cells). **Recommendation:** reserve fixed disabled slots only if throttle is a *pre-launch* run preference; otherwise the cull stands.
- **#13 cookie split** — P5 dropped it as "genuinely distinct controls"; 3 others kept it as a conceptual-model overlap. Kept (conceptual-model grounds), not as a dark pattern.
- **#14 two proxy surfaces** — P6 dropped the *existence of two entry points* as reasonable progressive disclosure (same ProxyPoolBar component); the surviving issue is the **contradictory pairing copy**, not the duplication.
- **#28 dedup count** — P3 and P6 dropped it as too speculative; only P4 kept it.

### Lone-wolf findings (🔸) — one pass only, for your judgment
#8 invalid-proxy real-IP leak *(Major — highest-priority lone wolf; verify the actual network path)* · #26 throttle "inactive" undefined · #27 expanded-cell exit · #28 dedup count · #33 light-theme top bar · #34 dim dark-theme chrome icons · #35 modal scrim · #36 Save ellipsis · #37 slot/partition off-by-one.

### needs-live-verification (🔬) queue
#8 (network path of an invalid-proxy cell — **highest priority**), #10 (hover reveals URL?), #11 (apply-on-relaunch semantics), #12 (is Reload already disabled on crash?), #13 (precedence of the two cookie controls), #14 (shared list?), #15 (filter vs batch count), #23 (does an outside click discard the typed name?), #27 (Esc exits expanded view?), #34 (measured contrast).
