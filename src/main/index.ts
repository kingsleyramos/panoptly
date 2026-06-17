import { app, BrowserWindow, ipcMain, WebContentsView, session as electronSession } from 'electron'
import type { WebContents, Session } from 'electron'
import { join } from 'path'
import { IPC } from '../shared/ipc'
import { parseProxyLine } from '../shared/proxyParser'
import { computeLayout, defaultWeights } from '../shared/layout'
import { CHROME_HEIGHT, CELL_CHROME_HEIGHT, DEFAULT_IP_ECHO_URL } from '../shared/constants'
import type {
  CellLaunchArgs,
  CellLaunchResult,
  CellStatusUpdatePayload,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  CellNavArgs,
  CellReloadArgs,
  CellLoadUrlArgs,
  GridSetSizeArgs,
  GridStatePayload,
  CellInfo,
  PanelHeightArgs,
  SetIpEchoUrlArgs,
  VerifyCellArgs,
} from '../shared/types'

const DEFAULT_COLS = 15
const DEFAULT_ROWS = 2
const DEFAULT_GAP = 4

// ── State ─────────────────────────────────────────────────────────────────

let gridCols = DEFAULT_COLS
let gridRows = DEFAULT_ROWS
let columnWeights = defaultWeights(DEFAULT_COLS)
let rowWeights = defaultWeights(DEFAULT_ROWS)
const gap = DEFAULT_GAP
let panelHeight = 0
let ipEchoUrl = DEFAULT_IP_ECHO_URL

interface ActiveCell {
  view: WebContentsView
  partition: string
  slotIndex: number
  status: CellStatusUpdatePayload['status']
}

let mainWindow: BrowserWindow | null = null
const activeCells = new Map<number, ActiveCell>()
const sessionCredentials = new Map<string, { username: string; password: string }>()

// ── Proxy auth ────────────────────────────────────────────────────────────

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

// ── Proxy verification ────────────────────────────────────────────────────

// §4: The verification request goes through the cell's own session so it
// reflects the actual exit IP of the proxy, not the host machine's IP.
async function verifyProxy(slotIndex: number, ses: Session): Promise<void> {
  const TIMEOUT_MS = 12000

  let result: CellProxyVerifiedPayload
  try {
    const fetchPromise = ses.fetch(ipEchoUrl)
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('verification timeout')), TIMEOUT_MS)
    )
    const res = await Promise.race([fetchPromise, timeoutPromise])
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const data = await res.json() as Record<string, unknown>

    const ip =
      (data['ip'] as string) ||
      (data['query'] as string) ||
      (data['ipAddress'] as string) || ''

    const country =
      (data['country_code'] as string) ||
      (data['countryCode'] as string) ||
      (data['country'] as string) || ''

    const city =
      (data['city'] as string) ||
      (data['regionName'] as string) || ''

    const geo = [country, city].filter(Boolean).join(', ')

    result = { slotIndex, ip, geo, dead: false }
  } catch {
    result = { slotIndex, ip: '', geo: '', dead: true }
  }

  mainWindow?.webContents.send(IPC.CELL_PROXY_VERIFIED, result)
}

// ── Layout helpers ────────────────────────────────────────────────────────

function getSlotRects(): ReturnType<typeof computeLayout> {
  if (!mainWindow) return []
  const [w, h] = mainWindow.getContentSize()
  return computeLayout(columnWeights, rowWeights, gap, w, h - CHROME_HEIGHT - panelHeight)
}

function getCellViewBounds(slotIndex: number): Electron.Rectangle | null {
  const rects = getSlotRects()
  const rect = rects[slotIndex]
  if (!rect) return null
  return {
    x: rect.x,
    y: rect.y + CHROME_HEIGHT + panelHeight + CELL_CHROME_HEIGHT,
    width: rect.width,
    height: Math.max(0, rect.height - CELL_CHROME_HEIGHT),
  }
}

function layoutAllCells(): void {
  for (const cell of activeCells.values()) {
    const bounds = getCellViewBounds(cell.slotIndex)
    if (bounds) cell.view.setBounds(bounds)
  }
}

function buildGridState(): GridStatePayload {
  const cells: CellInfo[] = []
  const totalSlots = gridRows * gridCols
  for (let i = 0; i < totalSlots; i++) {
    const active = activeCells.get(i)
    cells.push({ slotIndex: i, state: active ? 'live' : 'empty', status: active ? active.status : 'idle' })
  }
  return { rows: gridRows, cols: gridCols, gap, cells }
}

function pushGridState(): void {
  mainWindow?.webContents.send(IPC.GRID_STATE_UPDATE, buildGridState())
}

function pushNavState(slotIndex: number, wc: WebContents): void {
  const payload: CellNavStatePayload = {
    slotIndex, url: wc.getURL(),
    canGoBack: wc.canGoBack(), canGoForward: wc.canGoForward(), isLoading: wc.isLoading(),
  }
  mainWindow?.webContents.send(IPC.CELL_NAV_STATE, payload)
}

// ── Window ────────────────────────────────────────────────────────────────

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Panoptly',
    webPreferences: {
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

  mainWindow.on('resize', () => { layoutAllCells(); pushGridState() })
  mainWindow.webContents.on('did-finish-load', pushGridState)
}

// ── IPC handlers ──────────────────────────────────────────────────────────

ipcMain.handle(IPC.PING, () => 'pong from main')

ipcMain.handle(IPC.SET_IP_ECHO_URL, (_event, args: SetIpEchoUrlArgs): void => {
  ipEchoUrl = args.url || DEFAULT_IP_ECHO_URL
})

ipcMain.handle(IPC.VERIFY_CELL, async (_event, args: VerifyCellArgs): Promise<void> => {
  const cell = activeCells.get(args.slotIndex)
  if (!cell) return
  await verifyProxy(args.slotIndex, cell.view.webContents.session)
})

ipcMain.handle(IPC.PANEL_HEIGHT_CHANGE, (_event, args: PanelHeightArgs): void => {
  panelHeight = args.panelHeight
  layoutAllCells()
  pushGridState()
})

ipcMain.handle(IPC.GRID_SET_SIZE, (_event, args: GridSetSizeArgs): void => {
  const newCols = Math.max(1, Math.min(args.cols, 30))
  const newRows = Math.max(1, Math.min(args.rows, 20))
  const newSlotCount = newCols * newRows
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

  const existing = activeCells.get(slotIndex)
  if (existing) {
    mainWindow.contentView.removeChildView(existing.view)
    existing.view.webContents.close()
    activeCells.delete(slotIndex)
    sessionCredentials.delete(partition)
  }

  const ses = electronSession.fromPartition(partition)

  if (proxy.valid) {
    await ses.setProxy({ proxyRules: `${proxy.host}:${proxy.port}` })
    if (proxy.username && proxy.password) {
      sessionCredentials.set(partition, { username: proxy.username, password: proxy.password })
    }
  }

  const view = new WebContentsView({
    webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false },
  })

  const bounds = getCellViewBounds(slotIndex)
  if (bounds) view.setBounds(bounds)
  mainWindow.contentView.addChildView(view)

  const cell: ActiveCell = { view, partition, slotIndex, status: 'loading' }
  activeCells.set(slotIndex, cell)

  const wc = view.webContents

  const pushStatus = (status: ActiveCell['status']): void => {
    cell.status = status
    event.sender.send(IPC.CELL_STATUS_UPDATE, { cellId, status } as CellStatusUpdatePayload)
    pushGridState()
  }

  const nav = (): void => pushNavState(slotIndex, wc)
  wc.on('did-start-loading', nav)
  wc.on('did-stop-loading', nav)
  wc.on('did-finish-load', nav)
  wc.on('did-navigate', nav)
  wc.on('did-navigate-in-page', nav)
  wc.on('did-start-loading', () => pushStatus('loading'))
  wc.on('did-finish-load', () => pushStatus('live'))
  wc.on('did-fail-load', () => pushStatus('dead'))

  pushStatus('loading')
  wc.loadURL(url).catch(() => pushStatus('dead'))

  // §4: trigger proxy verification immediately through the cell's own session
  verifyProxy(slotIndex, ses)

  return { cellId }
})

ipcMain.handle(IPC.CELL_NAVIGATE_BACK, (_e, a: CellNavArgs): void => {
  activeCells.get(a.slotIndex)?.view.webContents.goBack()
})

ipcMain.handle(IPC.CELL_NAVIGATE_FORWARD, (_e, a: CellNavArgs): void => {
  activeCells.get(a.slotIndex)?.view.webContents.goForward()
})

ipcMain.handle(IPC.CELL_LOAD_URL, (_e, a: CellLoadUrlArgs): void => {
  activeCells.get(a.slotIndex)?.view.webContents.loadURL(a.url).catch(() => {})
})

ipcMain.handle(IPC.CELL_RELOAD, async (_e, args: CellReloadArgs): Promise<void> => {
  const cell = activeCells.get(args.slotIndex)
  if (!cell) return
  const wc = cell.view.webContents
  const ses = wc.session
  switch (args.mode) {
    case 'normal':             wc.reload(); break
    case 'hard':               wc.reloadIgnoringCache(); break
    case 'hard-clear-cookies':
      await ses.clearStorageData({ storages: ['cookies'] })
      wc.reloadIgnoringCache()
      break
    case 'clear-all':
      await ses.clearStorageData({ storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'caches'] })
      wc.reloadIgnoringCache()
      break
  }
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
