# E1 engine proof (throwaway)

Proves cells drawn inside the renderer meet R1 to R5 at 30 live proxied cells. Outcome and numbers: [ADR 0002](../../docs/adr/0002-cell-rendering.md). Nothing here is imported by `src/`.

```
npm run poc:e1                                   # interactive, <webview>, 30 cells
npm run poc:e1 -- --mode=osr --cells=12          # offscreen + shared texture
npm run poc:e1 -- --mode=webview --auto          # run every measure, write results/<mode>-<cells>.json
npm run poc:e1:pack                              # Windows installer in poc/e1/out/dist
```

Modes: `webview` (A), `osr` (B), `wcv` (today's native `WebContentsView`, memory/CPU baseline only). All traffic is offline: `tests/e2e/servers.ts` (content server, tagging proxy) plus `proxies.cjs` (an HTTP proxy that requires a login, a SOCKS5 server that requires a login, and the in-app SOCKS5 relay). `--auto` runs on Windows only (CPU and GPU come from PowerShell counters) and moves nothing on screen except its own window.

Files: `run.cjs` bundles the test servers and starts Electron · `main.cjs` sets up cells, proxies and every measurement · `index.html` is the host grid · `preload.cjs` receives offscreen frames · `results/` holds the committed runs.
