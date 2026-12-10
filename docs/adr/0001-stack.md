# 0001. Stack for the Panoptly rebuild

**Status:** Accepted, 2026-12-10. The client delegated the technical choices to the tech lead.
**Revisit:** when E1 (engine proof) reports. If neither cell approach passes R1 to R4 at 30 cells, this record is reopened.

## Context
Panoptly is being rebuilt from scratch. Today every cell is a native `WebContentsView`, a separate OS-level surface drawn above the app. That breaks R1 (overlays), R2 (smooth resize) and R3 (clean clipping) from `docs/brief.md`, and no amount of UI work fixes it. The client wanted something small, leaned towards Rust, and didn't require Chromium.

## Decision
1. **Electron, rewritten.** The proxy-parsing, verification and credential logic is carried over where it's sound. The shell, cell model and UI are new.
2. **Cells are drawn inside the renderer, not as native views.** First choice: the `<webview>` tag. Plan B: offscreen rendering with `useSharedTexture` and the `sharedTexture` module, painted into the renderer. E1 builds both on one harness at 25 to 30 live proxied cells and picks one using the measures listed below.
3. **UI:** TypeScript, React, plain CSS over design tokens.
4. **SOCKS5 with a login** goes through a small local relay inside the app, because Chromium doesn't support SOCKS5 authentication.
5. **IP echo default:** the client's own `ip.kingsleyramos.dev`. ipapi.co stays as an optional setting.
6. **CI and releases:** GitHub Actions (free while the repo is public) and GitHub Releases for installers and auto-update.
7. **Signing is deferred** until the app is shared. Costs are in `docs/services.md`.

## Options rejected
- **Tauri 2 (Rust, system webviews).** Child webviews are native windows (on Windows) and `NSView` subviews (on macOS), so R1 to R3 fail in the same way they do today. WebView2 needs a separate browser environment, and so a separate process tree, for each distinct proxy. WKWebView proxies need macOS 14 or later, and a WebKit bug means proxy credentials are never sent ([webkit 264309](https://bugs.webkit.org/show_bug.cgi?id=264309)). Multi-webview support is still behind Tauri's `unstable` flag. Two different engines would also show users different results.
- **CEF offscreen with a Rust or C++ host.** Meets R1 to R4 on paper, but we'd build and maintain the whole shell for nothing Electron offscreen rendering doesn't already give us. The install size is about the same, since both ship Chromium.
- **WebView2 CompositionController.** Windows only, with documented lower frame rates. macOS has no equivalent.
- **Servo.** Its embedding API is still changing and it isn't compatible enough with real sites for QA work.
- **Keeping `WebContentsView`.** This is the cause of the problem.

## Consequences
- The Chromium engine sets a minimum install size. The ~100 MB installer target is measured in E1, not promised. Today's unpacked build is 291 MB.
- **Risk:** Electron's docs recommend against `<webview>` and warn about instability in rendering, navigation and event routing. Plan B is an Experimental API. E1 de-risks both, and the cell layer sits behind one small module so the approach can be swapped.
- Rust is not used. It would save almost nothing next to Chromium's size and memory.

## What E1 must measure
Memory and process count at 30 live cells. Idle CPU/GPU, and CPU/GPU with every cell playing video. Frame time and flicker while dragging a window resize. Click and hover accuracy under a scaled grid and in partly clipped cells. A modal and a tooltip drawn over a live cell. Broadcast latency from 1 cell to 29. HTTP and SOCKS5 proxy logins, including through the relay. For plan B only: frames per second per cell, and whether the texture pool runs out at 30 cells.

## Sources (fetched 2026-12-10)
[webview tag](https://www.electronjs.org/docs/latest/api/webview-tag) ·
[offscreen rendering](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering) ·
[sharedTexture](https://www.electronjs.org/docs/latest/api/shared-texture) ·
[wry WebViewBuilder](https://docs.rs/wry/latest/wry/struct.WebViewBuilder.html) ·
[Tauri webview API](https://v2.tauri.app/reference/javascript/api/namespacewebview/) ·
[WebView2 browser arguments](https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.core.corewebview2environmentoptions.additionalbrowserarguments) ·
[WebView2 composition control](https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.wpf.webview2compositioncontrol) ·
[Chromium proxy docs (no SOCKS5 auth)](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md) ·
[cef-rs](https://github.com/tauri-apps/cef-rs) · Earlier spike: commit `a139e653` (`poc/webview`, later reverted).
