# Panoptly docs

| Document | What it covers |
|---|---|
| [qa-log.md](qa-log.md) | Running QA log: audit program, findings, done/in-progress/backlog. **Start here** when resuming work. |
| [user-guide.md](user-guide.md) | End-user reference — toolbar, views, proxy formats, shortcuts, settings. Mirrors the in-app F1 guide. |
| [THREAT-MODEL.md](THREAT-MODEL.md) | Full privacy threat model: assets, adversaries, trust boundaries, control matrix, residual risks. Read before touching proxy/verify/session/IPC code. |
| [FIX-PLAYBOOK.md](../FIX-PLAYBOOK.md) | Step-by-step guide for running audit fixes with AI (Tier 1-4, PR map, prompts). |
| [release.md](release.md) | Release engineering: current pipeline, signing/notarization gaps, version policy (audit #6 output). |

## Architecture quick-reference

The authoritative mental model is in [ARCHITECTURE.md](../ARCHITECTURE.md). A condensed version:


- **Main process** (`src/main/index.ts`) owns every `WebContentsView` and `Session`.
- **Renderer** sends intents over IPC only (channels in `src/shared/ipc.ts`, bridged as `window.panoptly`).
- A **cell** is a `WebContentsView` on `session.fromPartition(partition)` — one session per cell, per-cell proxy applied at runtime via `ses.setProxy(...)`.
- **Proxy verification** fetches the IP-echo URL through the cell's own session and compares the exit IP against the machine's real IP (`evaluateEgress` in `src/shared/leakCheck.ts`).

## Key conventions

- Never commit directly to `main` — all work on `fix/…` or `design-refresh/…` branches.
- Run `npm run typecheck && npm run test:run` before every commit.
- Add new items to `qa-log.md` before starting them; move to Done when shipped.
- Security and privacy controls must verify **real state**, not config booleans.
