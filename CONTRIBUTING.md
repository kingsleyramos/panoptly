# Contributing to Panoptly

Thank you for your interest in contributing. This document captures the conventions that keep the codebase coherent and CI green.

---

## Branches

- **Never commit directly to `main`.** Always run `git branch --show-current` before committing.
- Create a branch per work unit: `git checkout -b fix/<slug>` or `feat/<slug>`.
- Branch off `main` (or the most recent feature branch if stacking).
- Target `main` for all PRs.

## Commit style

- One focused commit per finished-and-verified unit. Do not batch a whole session into one commit.
- Message format: `type(scope): short imperative summary` — e.g. `fix(main): delete stale httpStatusBySlot on CELL_CLOSE`
- Add the trailer on every commit:
  ```
  Co-Authored-By: <name> <email>
  ```
- Keep the body factual: the WHY and the invariant preserved, not a summary of what lines changed.

## Before every commit

Run all three gates in order — they must all be green:

```bash
npm run typecheck   # tsc --noEmit for both main and renderer tsconfigs
npm run test:run    # Vitest unit suite (src/**/__tests__/**)
```

E2E and visual regression are slower and run in CI; run them locally before a PR that touches the main process, IPC surface, or visual layout:

```bash
npm run build
npm run test:e2e       # Playwright — requires a build first
npm run test:visual    # Playwright screenshot comparison — requires a build first
```

> **Visual baselines**: if your change intentionally alters the UI, regenerate with `npm run test:visual:update` and commit the updated PNGs. Reviewing the diffs before committing is important — a stale baseline reads as a pass.

## Testing conventions

- Test framework: **Vitest** (not Jest). Unit tests live co-located in `__tests__/` folders next to the code under test.
- Component tests use `@testing-library/react`.
- The `window.panoptly` bridge is mocked globally in `src/test-setup.ts` as `mockPanoptly`. Import it for assertion: `import { mockPanoptly } from '../../../test-setup'`.
- E2E tests live in `tests/e2e/` and use Playwright against a live Electron build. No test touches a real proxy or ipapi.co — local stub servers handle all network calls.

## Architecture rules (enforced; don't bypass)

- The **main process** owns every `WebContentsView` and `Session`. The renderer sends **IPC intents only** — it never creates native views.
- All IPC channels are declared in `src/shared/ipc.ts` and bridged in `src/preload/index.ts`.
- Proxy **passwords** live only in the OS credential store and the main process. They are never sent across IPC to the renderer and never written to disk in workspace or pool files (except for the explicit opt-in cleartext export).
- `contextIsolation: true`, `nodeIntegration: false` — no exceptions.

## Code style

- TypeScript strict mode. The build does **not** typecheck the renderer; `npm run typecheck` does.
- CSS: plain global CSS with BEM class names (`.block__element--modifier`). No inline styles. No CSS Modules.
- No new Radix or Fluent dependencies — the design system is custom.
- Comments only for non-obvious WHY — not WHAT. No multi-line docstrings.
- Prefer editing existing files over creating new ones.
- Add `data-testid` attributes only where E2E needs a stable hook — not on styled leaf nodes.

## Pull requests

- PR title: concise imperative phrase under 70 chars.
- PR body: finding IDs + one-line summaries + a Verify line explaining how to confirm the fix.
- Keep PRs under ~400 changed lines. If a unit is bigger, split it.
- Add new work items to `docs/qa-log.md` before starting them (backlog → Done when shipped).

## Adding docs

Do not create planning documents or analysis writeups — use the PR description. `docs/qa-log.md` is the central handoff and audit-program checklist. `CLAUDE.md` is the AI-onboarding file; keep it synchronized with the actual code structure.
