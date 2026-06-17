import { app, BrowserWindow, ipcMain, WebContentsView, session as electronSession } from 'electron'
import { join } from 'path'
import { IPC } from '../shared/ipc'
import { parseProxyLine } from '../shared/proxyParser'
import { computeLayout, defaultWeights } from '../shared/layout'
import type {
  CellLaunchArgs,
  CellLaunchResult,
  CellStatusUpdatePayload,
  GridSetSizeArgs,
  GridStatePayload,
  CellInfo,
} from '../shared/types'

// Must match CHROME_HEIGHT in App.tsx — both read from this logical constant so
// setBounds and the React toolbar never drift apart (§3 rule 3).
const CHROME_HEIGHT = 60

// Default grid: 15 cols × 2 rows (mobile aspect ratio, §4).
const DEFAULT_COLS = 15
const DEFAULT_ROWS = 2
const DEFAULT_GAP = 4

// ── Grid state ────────────────────────────────────────────────────────────

let gridCols = DEFAULT_COLS
let gridRows = DEFAULT_ROWS
let columnWeights = defaultWeights(DEFAULT_COLS)
let rowWeights = defaultWeights(DEFAULT_ROWS)
const gap = DEFAULT_GAP

interface ActiveCell {
  view: WebContentsView
  partition: string
  slotIndex: number
  status: CellStatusUpdatePayload['status']
}

let mainWindow: BrowserWindow | null = null
// §3 rule 4: one isolated session per cell — keyed by slotIndex
const activeCells = new Map<number, ActiveCell>()

// §3 rule 5: credentials stored by partition; supplied only in the login event
const sessionCredentials = new Map<string, { username: string; password: string }>()

// ── Proxy auth ────────────────────────────────────────────────────────────

// §3 rule 5: proxy auth via login event only — never embedded in proxyRules
app.on('login', (event, webContents, _details, authInfo, callback) => {
  if (!authInfo.isProxy) return
  const ses = webContents.session
  for (const [partition, creds] of sessionCredentials) {
    if (electronSession.fromPartition(partition) === ses) {
      event.preventDefault()
      callback(creds.username, creds.password)
      return
    }
  }
})

// ── Layout helpers ────────────────────────────────────────────────────────

// §3 rule 3: all bounds computed from the same layout function; never hardcoded
function getSlotRects(): ReturnType<typeof computeLayout> {
  if (!mainWindow) return []
  const [w, h] = mainWindow.getContentSize()
  return computeLayout(columnWeights, rowWeights, gap, w, h - CHROME_HEIGHT)
}

function layoutAllCells(): void {
  const rects = getSlotRects()
  for (const cell of activeCells.values()) {
    const rect = rects[cell.slotIndex]
    if (rect) {
      // Add CHROME_HEIGHT so the cell starts below the React toolbar
      cell.view.setBounds({ x: rect.x, y: rect.y + CHROME_HEIGHT, width: rect.width, height: rect.height })
    }
  }
}

function buildGridState(): GridStatePayload {
  const cells: CellInfo[] = []
  const totalSlots = gridRows * gridCols
  for (let i = 0; i < totalSlots; i++) {
    const active = activeCells.get(i)
    cells.push({
      slotIndex: i,
      state: active ? 'live' : 'empty',
      status: active ? active.status : 'idle',
    })
  }
  return { rows: gridRows, cols: gridCols, gap, cells }
}

function pushGridState(): void {
  mainWindow?.webContents.send(IPC.GRID_STATE_UPDATE, buildGridState())
}

// ── Window ────────────────────────────────────────────────────────────────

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

  mainWindow.on('resize', () => {
    layoutAllCells()
    pushGridState()
  })

  // Push initial grid state once the renderer is ready
  mainWindow.webContents.on('did-finish-load', pushGridState)
}

// ── IPC handlers ──────────────────────────────────────────────────────────

ipcMain.handle(IPC.PING, () => 'pong from main')

ipcMain.handle(IPC.GRID_SET_SIZE, (_event, args: GridSetSizeArgs): void => {
  const newCols = Math.max(1, Math.min(args.cols, 30))
  const newRows = Math.max(1, Math.min(args.rows, 20))
  const newSlotCount = newCols * newRows

  // Remove cells that fall outside the new grid (they'll show as empty slots)
  for (const [slotIndex, cell] of activeCells) {
    if (slotIndex >= newSlotCount) {
      mainWindow?.contentView.removeChildView(cell.view)
      cell.view.webContents.close()
      activeCells.delete(slotIndex)
      sessionCredentials.delete(cell.partition)
    }
  }

  gridCols = newCols
  gridRows = newRows
  columnWeights = defaultWeights(newCols)
  rowWeights = defaultWeights(newRows)

  layoutAllCells()
  pushGridState()
})

ipcMain.handle(IPC.CELL_LAUNCH, async (event, args: CellLaunchArgs): Promise<CellLaunchResult> => {
  if (!mainWindow) throw new Error('No main window')

  const { slotIndex, proxyLine, url } = args
  const proxy = parseProxyLine(proxyLine)
  const cellId = `cell-${slotIndex}`
  const partition = `persist:${cellId}`

  // Tear down any existing cell in this slot
  const existing = activeCells.get(slotIndex)
  if (existing) {
    mainWindow.contentView.removeChildView(existing.view)
    existing.view.webContents.close()
    activeCells.delete(slotIndex)
    sessionCredentials.delete(partition)
  }

  // §3 rule 4: one isolated session per cell
  const ses = electronSession.fromPartition(partition)

  if (proxy.valid) {
    // §3 rule 5: proxy set on session; credentials supplied via login event only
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

  // §3 rule 3: position via layout function, not CSS
  const rects = getSlotRects()
  const rect = rects[slotIndex]
  if (rect) {
    view.setBounds({ x: rect.x, y: rect.y + CHROME_HEIGHT, width: rect.width, height: rect.height })
  }

  // §3 rule 1: main process owns all views
  mainWindow.contentView.addChildView(view)

  const cell: ActiveCell = { view, partition, slotIndex, status: 'loading' }
  activeCells.set(slotIndex, cell)

  const pushStatus = (status: ActiveCell['status']): void => {
    cell.status = status
    event.sender.send(IPC.CELL_STATUS_UPDATE, { cellId, status } as CellStatusUpdatePayload)
    pushGridState()
  }

  pushStatus('loading')
  view.webContents.on('did-start-loading', () => pushStatus('loading'))
  view.webContents.on('did-finish-load', () => pushStatus('live'))
  view.webContents.on('did-fail-load', () => pushStatus('dead'))

  view.webContents.loadURL(url).catch(() => pushStatus('dead'))

  return { cellId }
})

// ── App lifecycle ─────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
