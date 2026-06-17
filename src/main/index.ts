import { app, BrowserWindow, ipcMain, WebContentsView, session as electronSession } from 'electron'
import { join } from 'path'
import { IPC } from '../shared/ipc'
import { parseProxyLine } from '../shared/proxyParser'
import type { CellLaunchArgs, CellLaunchResult, CellStatusUpdatePayload } from '../shared/types'

// Must match CHROME_HEIGHT in App.tsx — both read from this logical constant so
// setBounds and the React toolbar never drift apart (§3 rule 3).
const CHROME_HEIGHT = 60

interface ActiveCell {
  view: WebContentsView
  partition: string
  id: string
}

let mainWindow: BrowserWindow | null = null
const activeCells = new Map<string, ActiveCell>()

// §3 rule 5: credentials stored by partition; supplied only in the login event —
// never embedded in proxyRules strings.
const sessionCredentials = new Map<string, { username: string; password: string }>()

// §3 rule 5: proxy auth is NOT set in proxyRules; we handle it here by matching
// the webContents' session back to the partition we set credentials for.
app.on('login', (event, webContents, _details, authInfo, callback) => {
  if (!authInfo.isProxy) return

  const ses = webContents.session
  for (const [partition, creds] of sessionCredentials) {
    // fromPartition returns the same Session instance for the same partition string,
    // so reference equality is the correct comparison.
    if (electronSession.fromPartition(partition) === ses) {
      event.preventDefault()
      callback(creds.username, creds.password)
      return
    }
  }
})

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Panoptly',
    webPreferences: {
      // §3 rule 6: all IPC through contextBridge preload; no nodeIntegration
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Reposition all cells whenever the window changes size
  mainWindow.on('resize', repositionAllCells)
}

// §3 rule 3: single source of truth for cell rectangles — both setBounds calls
// and the React chrome overlay read from the same CHROME_HEIGHT constant.
function getCellBounds(): Electron.Rectangle {
  const [w, h] = mainWindow!.getContentSize()
  return { x: 0, y: CHROME_HEIGHT, width: w, height: h - CHROME_HEIGHT }
}

function repositionAllCells(): void {
  if (!mainWindow) return
  const bounds = getCellBounds()
  for (const cell of activeCells.values()) {
    cell.view.setBounds(bounds)
  }
}

ipcMain.handle(IPC.PING, () => 'pong from main')

ipcMain.handle(IPC.CELL_LAUNCH, async (event, args: CellLaunchArgs): Promise<CellLaunchResult> => {
  if (!mainWindow) throw new Error('No main window')

  const proxy = parseProxyLine(args.proxyLine)
  const cellId = 'cell-0'
  const partition = `persist:${cellId}`

  // Tear down any existing cell in this slot
  const existing = activeCells.get(cellId)
  if (existing) {
    mainWindow.contentView.removeChildView(existing.view)
    existing.view.webContents.close()
    activeCells.delete(cellId)
    sessionCredentials.delete(partition)
  }

  // §3 rule 4: one isolated session per cell via fromPartition
  const ses = electronSession.fromPartition(partition)

  if (proxy.valid) {
    // §3 rule 5: proxy server set on the session object; credentials go to the
    // login event handler above, NOT into the proxyRules string.
    await ses.setProxy({ proxyRules: `${proxy.host}:${proxy.port}` })
    if (proxy.username && proxy.password) {
      sessionCredentials.set(partition, { username: proxy.username, password: proxy.password })
    }
  }

  // §3 rule 2: cells are WebContentsView, not iframes or <webview>
  const view = new WebContentsView({
    webPreferences: {
      session: ses,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // §3 rule 3: position by pixel bounds — no CSS layout
  view.setBounds(getCellBounds())

  // §3 rule 1: main process owns all views; renderer only sends intent over IPC
  mainWindow.contentView.addChildView(view)
  activeCells.set(cellId, { view, partition, id: cellId })

  const pushStatus = (status: CellStatusUpdatePayload['status']): void => {
    event.sender.send(IPC.CELL_STATUS_UPDATE, { cellId, status } as CellStatusUpdatePayload)
  }

  pushStatus('loading')
  view.webContents.on('did-start-loading', () => pushStatus('loading'))
  view.webContents.on('did-finish-load', () => pushStatus('live'))
  view.webContents.on('did-fail-load', () => pushStatus('dead'))

  view.webContents.loadURL(args.url).catch(() => pushStatus('dead'))

  return { cellId }
})

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
