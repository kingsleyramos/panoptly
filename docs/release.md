# Release engineering

> **Status:** foundations established (0.2.0); signing, notarization, and auto-update are the next steps. This document records what is required and what is missing — the output of audit #6.

## Current pipeline

```
npm run build:win   →  generate-icon  +  electron-vite build  +  electron-builder --win
npm run build:mac   →  generate-icon  +  electron-vite build  +  electron-builder --mac
```

Output lands in `dist/` (portable `.exe` + MSI for Windows; `.dmg` + `.zip` for macOS).

## What exists

| Area | State |
|---|---|
| Artifact format | Windows portable + MSI; macOS DMG + ZIP |
| CI | `npm audit` + typecheck + lint + unit tests on every PR (`ci.yml`) |
| Version hygiene | `package.json` version; CHANGELOG |
| Dependency monitoring | Dependabot (weekly npm + Actions) |

## Gaps (audit #6 findings — not yet implemented)

### Code signing + notarization (High)

- **Windows**: Electron-builder supports `win.certificateFile` + `win.certificatePassword` (or `CSC_LINK`/`CSC_KEY_PASSWORD` env vars). Without signing, SmartScreen blocks the installer on every user's machine.
- **macOS**: requires an Apple Developer certificate + `afterSign` hook calling `electron-notarize`; `hardened-runtime: true`. Without notarization, Gatekeeper quarantines the `.dmg`.
- **What to do**: obtain code-signing certificates; add `GH_TOKEN`, `CSC_LINK`, `CSC_KEY_PASSWORD` (Windows), `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` (macOS) as repository secrets; configure `electron-builder.yml` publish block.

### Auto-update (Medium)

- Electron's `autoUpdater` module (backed by Squirrel) requires a `publish` target in electron-builder (e.g. GitHub Releases with `provider: github`).
- The `update-electron-app` package is the simplest integration for GitHub Releases.
- No auto-update path exists today — users must download manually.

### Release automation (Medium)

Add a `release.yml` workflow triggered on `push: tags: ['v*']` that:
1. Runs `npm run verify` (typecheck + lint + tests)
2. Builds signed artifacts for both platforms (`npm run build:win`, `npm run build:mac`)
3. Creates a GitHub Release and uploads artifacts
4. Updates `CHANGELOG.md` (or reads it) for the release notes

### Supply-chain integrity (Low — DEP-6)

- Electron-builder downloads NSIS/WiX/signing tools at build time; there is no integrity pinning or SBOM.
- Consider `@cyclonedx/cyclonedx-npm` to generate an SBOM on each release.
- Lock `electron-builder` to an exact version in `package.json` (currently `^26`) to prevent a surprise minor that changes download behaviour.

## Version policy

- `MAJOR` — breaking change to saved file format or IPC protocol.
- `MINOR` — new user-visible features (new cell mode, new export format, …).
- `PATCH` — bug fixes, security patches, dependency updates.

Bump `package.json version` and add a `CHANGELOG.md` entry in the same PR as the work, not as a separate commit. The Git tag `vX.Y.Z` triggers the release workflow (when it exists).
