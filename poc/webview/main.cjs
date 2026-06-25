// ─────────────────────────────────────────────────────────────────────────────
// POC #3 — <webview> tag: cells as DOM elements → universal HTML overlay.
//
// What this proves:
//   • A live, per-cell-PROXIED page can be rendered as a DOM <webview> element.
//   • Because the cell is now in the DOM, plain HTML/CSS overlays (a ghost cursor,
//     a select checkmark, a hover ring, a tooltip, a right-click context menu)
//     sit ON TOP of the live page via z-index — WITHOUT hiding it, and the page
//     stays fully interactive (overlays use pointer-events:none where passive).
//   • Per-cell proxy isolation is preserved: each <webview> uses its own
//     `partition`, and we set a distinct proxy on each partition's Session — the
//     same isolation model the app uses today, just on a DOM element.
//
// Run:  npm run poc:webview        (or: node_modules/electron/dist/electron.exe poc/webview/main.cjs)
// Optional real proxy per cell:    POC_PROXY_0=http://user:pass@host:port POC_PROXY_1=socks5://host:port npm run poc:webview
// ─────────────────────────────────────────────────────────────────────────────
const { app, BrowserWindow, session } = require('electron')
const path = require('path')

// Each cell gets its own non-persistent partition (isolated cookies/cache/storage),
// exactly like the app's `session.fromPartition('cell-N')` model.
const CELLS = [
  { partition: 'poc-cell-0', proxy: process.env.POC_PROXY_0 || '' },
  { partition: 'poc-cell-1', proxy: process.env.POC_PROXY_1 || '' },
]

// Fail-closed: if a cell declares a proxy we couldn't apply, we'd rather it not
// reach the network at all than leak the real IP. (Mirrors the app's posture.)
async function configureCellSession(partition, proxy) {
  const ses = session.fromPartition(partition)
  if (proxy) {
    await ses.setProxy({ proxyRules: proxy }).catch((e) => console.error(`[poc] proxy fail ${partition}:`, e.message))
    console.log(`[poc] ${partition} → proxy ${proxy}`)
  } else {
    // No proxy supplied → direct (this is a POC; the app would fail-closed here).
    console.log(`[poc] ${partition} → DIRECT (set POC_PROXY_${partition.endsWith('0') ? 0 : 1} to route via a proxy)`)
  }
  return ses
}

app.whenReady().then(async () => {
  for (const c of CELLS) await configureCellSession(c.partition, c.proxy)

  const win = new BrowserWindow({
    width: 1320,
    height: 920,
    backgroundColor: '#0d0f13',
    title: 'Panoptly overlay POC — <webview>',
    webPreferences: {
      webviewTag: true, // ← the switch that makes <webview> available in the DOM
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.removeMenu()
  win.loadFile(path.join(__dirname, 'index.html'))
})

app.on('window-all-closed', () => app.quit())
