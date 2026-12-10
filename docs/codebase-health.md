# Codebase health

Tech lead's health pass at agency setup, taken on `main` (2026-12-10). Re-run before big planning rounds.

## What it is and how it runs

Panoptly is an Electron 42 desktop app (React 18 + TypeScript, built with electron-vite, npm) that shows a grid of Chromium browsers, each with its own proxy and session. The main process owns every `WebContentsView` and `Session`; the renderer only sends intents over IPC (`src/shared/ipc.ts`, bridged in `src/preload/index.ts`). About 21k lines of TypeScript under `src/`. `CLAUDE.md` holds the architecture and test-harness detail.

- Dev: `npm run dev`. Build: `npm run build`. Installers: `npm run build:win` / `build:mac`.
- Commands the agency uses are in `agency.json`.

## Tests

| Suite | State |
|---|---|
| Unit/component (Vitest, `npm run test:run`) | 51 files, 558 tests, all passing. Co-located `__tests__/` folders |
| Typecheck (`npm run typecheck`) | Passing |
| E2E (Playwright over CDP, `tests/e2e`) | Exists and is fully offline, but **stale since the design refresh**; pending a reconciliation pass (see `docs/qa-log.md`) |
| Visual regression | Baselines predate the grid-sizing redesign and need a regen; needs a display at least ~1040px tall |
| Lint | No linter configured |

CI (added by agency setup) runs install, typecheck, unit tests and build. It does not run E2E or visual until those suites are reconciled.

## Dependencies

- `npm audit` (production deps): 0 issues. Full tree: 29 (2 critical, 11 high), almost all in build and test tooling (`tar`, `cross-spawn`, `vite`, `postcss`, ...), mostly fixed by in-range updates.
- **Electron is the exception that matters.** It's a devDependency, so `--omit=dev` hides it, but it is the browser engine the app ships. 42.5.0 is behind the 42.x line (42.11.18 available), and every patch release carries Chromium security fixes. Latest major is 45.
- Majors behind: React 18 → 19, electron-vite 3 → 6, Vitest 4 → 5, jsdom 29 → 31. Radix, lucide-react and Playwright are minor updates.

## Risky areas

- **Proxy routing, leak detection and session isolation** are the product's core promise; a regression there exposes the user's real IP. Covered by unit tests and offline E2E specs, but the E2E suite is stale, so today these rely on unit tests and manual QA. `docs/THREAT-MODEL.md` describes the trust boundaries.
- **Large files:** `src/main/index.ts` (~1.5k lines, the composition root, deliberately left after the main-process split) and `src/renderer/src/App.tsx` (~1.2k lines). Changes there touch many features at once.
- **Native views can't be overlaid by DOM**, so UI that sits over a live cell needs a different approach (POCs under `poc/` on separate branches).
- **Builds can serve a stale renderer bundle**; clear `out/` before E2E or visual runs.

## Debt, by impact on the product

1. **Electron patch updates** (42.5 → 42.11): security fixes in the engine that loads untrusted sites. Small, high value.
2. **Reconcile the E2E suite and regenerate visual baselines**, then add them to CI. Until then, the proxy-safety guarantees aren't checked automatically on every PR.
3. **Tooling updates** to clear the dev-dependency audit findings (in-range updates first).
4. **Add a linter** so CI catches what typecheck doesn't.
5. **Major upgrades** (React 19, electron-vite 6, Vitest 5, Electron 45): plan as separate tickets, not urgent.

## For the PM's brief

- The app has a working, tested core, but end-to-end proof that traffic goes through the proxy isn't automated right now. That's the main delivery risk.
- Keeping Electron current is ongoing work the product needs, since it's a browser.
