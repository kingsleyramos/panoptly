# 02-screens · 07 Settings dialog

Evidence: [11-settings-top--dark.png](../screenshots/11-settings-top--dark.png), [12-settings-bottom--dark.png](../screenshots/12-settings-bottom--dark.png).

One 720px dialog, eight sections in a single scroll column, Cancel/Save footer. Field quality is high (hints, info tooltips, sensible sliders with "Off" states, forced/disabled interplay for Ephemeral). The findings are one dead setting, one false claim, and structure.

---

### SET-01 · "Default URL" is a setting that does nothing
- **Severity**: Major
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L182–187; storage [settingsSchema.ts](../../src/main/settingsSchema.ts) L29; **no consumer** (verified: the only reads are the Settings UI itself and schema sanitization)
- **Problem**: The first field under Defaults promises "Pre-fills the launch bar for a new grid" — the launch bar was removed in the redesign and nothing reads `defaultUrl` anymore. Users set it, nothing ever happens, and they file it under "app is broken". A settings screen is a contract; a dead setting breaks trust in all the others.
- **Recommendation**: Either wire it to the Launch sheet (pre-fill the URLs column with it when the grid is empty — one line in the sheet's open-effect) and reword the hint ("Pre-fills the URL list for a new grid"), or delete the field + schema entry until the feature returns.
- **Effort**: S

### SET-02 · "Restore last session" hint describes the opposite of what happens
- **Severity**: Major
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L266–268 — hint: "Cells come back parked — nothing auto-navigates until you relaunch them."
- **Problem**: Restore actually relaunches live cells **live** immediately (that's the documented, tested behavior: "closing and reopening the app never parks"; [App.tsx](../../src/renderer/src/App.tsx) L411–431 restore comment, README). So the hint tells a privacy-sensitive user "nothing will hit the network on startup" when in fact every restored cell navigates and verifies on its proxy at launch. For this product that's a meaningful false promise, not a typo. (The Help guide repeats it — see DLG-02.)
- **Recommendation**: Replace the hint with the truth: "Live cells reopen live and reconnect through their proxies at startup; parked cells stay parked." If a no-network restore is desired, that's a feature request (restore-as-parked toggle), not a copy fix.
- **Effort**: S

### SET-03 · Eight sections, one long scroll, no way to jump
- **Severity**: Minor
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L157–387
- **Problem**: Appearance → Defaults → Launch → Privacy → Crash recovery → Memory governor → Verification endpoint → Credential store, in one column with uniform section headers. Finding "memory governor" means scrolling past ~20 rows; other surfaces want to deep-link (the parked card's governor explanations, the status-bar chips) and the deep-link mechanism (`initialTab`) exists but only 'performance' is defined and nothing calls it.
- **Recommendation**: Add a slim left nav inside the dialog (list of the 8 section labels, click = scrollIntoView, active section highlighted via IntersectionObserver) — dialog width to ~840px. Extend `SettingsSection` to all sections so NAV-08's deep-links work. No new dependencies needed.
- **Effort**: M

### SET-04 · Two save models in one dialog
- **Severity**: Minor
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L161–175 (theme applies instantly, hint apologizes: "Applies immediately — no need to save.") vs everything else (draft + Save settings)
- **Problem**: One control bypasses the draft model and the rest don't. Users who change three switches and hit Escape lose those but keep the theme change — an inconsistency you can't predict without reading the hint.
- **Recommendation**: For a desktop tool, instant-apply everything and drop Cancel/Save (VS Code / system-settings model): every field already writes a typed patch, and `settings.set` accepts partials. If keeping the draft model short-term, at minimum move Theme out of the dialog body (it's already in the toolbar's gear conceptually) or restyle it as clearly "live".
- **Effort**: M (instant-apply) / S (restyle)

### SET-05 · The DANGER pill reads as a state, not a warning
- **Severity**: Polish
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L301–303 — label "Allow direct fallback <Pill DANGER>"
- **Problem**: A solid red "DANGER" chip sits in the label row whether the switch is on or off — it looks like the setting is currently in a dangerous state even when safely off. The real message is "turning this ON is dangerous".
- **Recommendation**: Show the pill (or an amber→red treatment) only when the switch is on; when off, keep the info tooltip's warning. Matches the Export dialog's pattern (cleartext warning appears only while Passwords is ticked).
- **Effort**: S

### SET-07 · Credential store section — removed by decision
- **Severity**: — (decided 2026-07-02, [QUESTIONS.md](../QUESTIONS.md) round 2)
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L373–382
- **Note**: The whole "Credential store" section (status row + hint paragraph) leaves with the credential-store feature removal; no redesign needed. The section-nav proposal in SET-03 then covers 7 sections instead of 8.
- **Effort**: part of the removal PR

### SET-06 · Numeric grid-size fields accept impossible values silently
- **Severity**: Polish
- **Location**: [SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L226–234
- **Problem**: Default grid size inputs clamp on change (typing 99 becomes 30/20) with no feedback; typing junk leaves the previous value. Harmless but slightly spooky.
- **Recommendation**: Use the shared `Input` `invalid` state briefly, or step-buttons like the grid-sizing popover for consistency (same `DimStepper` pattern).
- **Effort**: S
