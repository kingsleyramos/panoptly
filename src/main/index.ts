import { app, BrowserWindow, ipcMain, WebContentsView, session as electronSession } from 'electron'
import type { WebContents, Session } from 'electron'
import { join } from 'path'
import { IPC } from '../shared/ipc'
import { parseProxyLine } from '../shared/proxyParser'
import { computeLayout, defaultWeights } from '../shared/layout'
import { CHROME_HEIGHT, CELL_CHROME_HEIGHT, DEFAULT_IP_ECHO_URL } from '../shared/constants'
import type {
  CellLaunchArgs, CellLaunchResult, CellStatusUpdatePayload,
  CellNavStatePayload, CellProxyVerifiedPayload,
  CellNavArgs, CellReloadArgs, CellLoadUrlArgs, CellCloseArgs,
  GridSetSizeArgs, GridStatePayload, CellInfo,
  PanelHeightArgs, SetIpEchoUrlArgs, VerifyCellArgs,
  ParkedCellInfo, ParkedTrayPayload, ParkedRemountArgs, ParkedDestroyArgs,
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
  persistent: boolean
  slotIndex: number
  status: CellStatusUpdatePayload['status']
}

interface ParkedCell {
  partition: string
  persistent: boolean
  originalSlotIndex: number
  lastUrl?: string
}

let mainWindow: BrowserWindow | null = null
const activeCells = new Map<number, ActiveCell>()         // slotIndex -> cell
const parkedCells = new Map<string, ParkedCell>()         // partition -> parked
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

async function verifyProxy(slotIndex: number, ses: Session): Promise<void> {
  let result: CellProxyVerifiedPayload
  try {
    const res = await Promise.race([
      ses.fetch(ipEchoUrl),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000)),
    ])
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json() as Record<string, unknown>
    const ip = (data['ip'] ?? data['query'] ?? data['ipAddress'] ?? '') as string
    const country = (data['country_code'] ?? data['countryCode'] ?? data['country'] ?? '') as string
    const city = (data['city'] ?? data['regionName'] ?? '') as string
    result = { slotIndex, ip, geo: [country, city].filter(Boolean).join(', '), dead: false }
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
    const b = getCellViewBounds(cell.slotIndex)
    if (b) cell.view.setBounds(b)
  }
}

function buildGridState(): GridStatePayload {
  const cells: CellInfo[] = []
  const total = gridRows * gridCols
  for (let i = 0; i < total; i++) {
    const a = activeCells.get(i)
    cells.push({ slotIndex: i, state: a ? 'live' : 'empty', status: a?.status ?? 'idle' })
  }
  return { rows: gridRows, cols: gridCols, gap, cells }
}

function pushGridState(): void { mainWindow?.webContents.send(IPC.GRID_STATE_UPDATE, buildGridState()) }

function pushParkedTray(): void {
  const cells: ParkedCellInfo[] = Array.from(parkedCells.values()).map(p => ({
    partition: p.partition,
    originalSlotIndex: p.originalSlotIndex,
    persistent: p.persistent,
    lastUrl: p.lastUrl,
  }))
  mainWindow?.webContents.send(IPC.PARKED_TRAY_UPDATE, { cells } as ParkedTrayPayload)
}

function pushNavState(slotIndex: number, wc: WebContents): void {
  mainWindow?.webContents.send(IPC.CELL_NAV_STATE, {
    slotIndex, url: wc.getURL(),
    canGoBack: wc.canGoBack(), canGoForward: wc.canGoForward(), isLoading: wc.isLoading(),
  } as CellNavStatePayload)
}

// ── Cell helpers ──────────────────────────────────────────────────────────

function parkCell(slotIndex: number): void {
  const cell = activeCells.get(slotIndex)
  if (!cell) return
  const lastUrl = cell.view.webContents.getURL()
  mainWindow?.contentView.removeChildView(cell.view)
  // Close webContents to free the renderer process; session data persists for persist: partitions
  cell.view.webContents.close()
  parkedCells.set(cell.partition, {
    partition: cell.partition,
    persistent: cell.persistent,
    originalSlotIndex: slotIndex,
    lastUrl: lastUrl || undefined,
  })
  activeCells.delete(slotIndex)
}

async function remountCell(partition: string, targetSlotIndex: number): Promise<void> {
  if (!mainWindow) return
  const parked = parkedCells.get(partition)
  if (!parked) return

  const ses = electronSession.fromPartition(partition)
  const view = new WebContentsView({
    webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false },
  })

  const bounds = getCellViewBounds(targetSlotIndex)
  if (bounds) view.setBounds(bounds)
  mainWindow.contentView.addChildView(view)

  const cell: ActiveCell = { view, partition, persistent: parked.persistent, slotIndex: targetSlotIndex, status: 'loading' }
  activeCells.set(targetSlotIndex, cell)
  parkedCells.delete(partition)

  const wc = view.webContents
  const nav = (): void => pushNavState(targetSlotIndex, wc)
  wc.on('did-start-loading', nav); wc.on('did-stop-loading', nav)
  wc.on('did-finish-load', nav); wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav)
  wc.on('did-start-loading', () => { cell.status = 'loading'; pushGridState() })
  wc.on('did-finish-load', () => { cell.status = 'live'; pushGridState() })
  wc.on('did-fail-load', () => { cell.status = 'dead'; pushGridState() })

  if (parked.lastUrl) {
    cell.status = 'loading'
    wc.loadURL(parked.lastUrl).catch(() => { cell.status = 'dead'; pushGridState() })
  } else {
    cell.status = 'idle'
  }

  pushGridState()
  pushParkedTray()
}

// ── Window ────────────────────────────────────────────────────────────────

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900, title: 'Panoptly',
    webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, nodeIntegration: false },
  })
  if (process.env['ELECTRON_RENDERER_URL']) mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else mainWindow.loadFile(join(__dirname, '../renderer/index.html'))

  mainWindow.on('resize', () => { layoutAllCells(); pushGridState() })
  mainWindow.webContents.on('did-finish-load', () => { pushGridState(); pushParkedTray() })
}

// ── IPC ───────────────────────────────────────────────────────────────────

ipcMain.handle(IPC.PING, () => 'pong from main')
ipcMain.handle(IPC.SET_IP_ECHO_URL, (_e, a: SetIpEchoUrlArgs): void => { ipEchoUrl = a.url || DEFAULT_IP_ECHO_URL })
ipcMain.handle(IPC.VERIFY_CELL, async (_e, a: VerifyCellArgs): Promise<void> => {
  const cell = activeCells.get(a.slotIndex)
  if (cell) await verifyProxy(a.slotIndex, cell.view.webContents.session)
})
ipcMain.handle(IPC.PANEL_HEIGHT_CHANGE, (_e, a: PanelHeightArgs): void => {
  panelHeight = a.panelHeight; layoutAllCells(); pushGridState()
})

ipcMain.handle(IPC.CELL_CLOSE, (_e, args: CellCloseArgs): void => {
  const cell = activeCells.get(args.slotIndex)
  if (!cell) return
  mainWindow?.contentView.removeChildView(cell.view)
  cell.view.webContents.close()
  activeCells.delete(args.slotIndex)
  sessionCredentials.delete(cell.partition)
  pushGridState(); pushParkedTray()
})

ipcMain.handle(IPC.GRID_SET_SIZE, (_e, args: GridSetSizeArgs): void => {
  const newCols = Math.max(1, Math.min(args.cols, 30))
  const newRows = Math.max(1, Math.min(args.rows, 20))
  const newSlotCount = newCols * newRows
  const oldSlotCount = gridCols * gridRows

  if (newSlotCount < oldSlotCount) {
    // Park cells that fall outside the new grid
    for (const slotIndex of Array.from(activeCells.keys())) {
      if (slotIndex >= newSlotCount) parkCell(slotIndex)
    }
  }

  gridCols = newCols; gridRows = newRows
  columnWeights = defaultWeights(newCols); rowWeights = defaultWeights(newRows)
  layoutAllCells()

  if (newSlotCount > oldSlotCount) {
    // Auto-remount parked cells that now fit
    const remountPromises: Promise<void>[] = []
    for (const [partition, parked] of parkedCells) {
      if (parked.originalSlotIndex < newSlotCount && !activeCells.has(parked.originalSlotIndex)) {
        remountPromises.push(remountCell(partition, parked.originalSlotIndex))
      }
    }
    Promise.all(remountPromises).then(() => { pushGridState(); pushParkedTray() })
    return
  }

  pushGridState(); pushParkedTray()
})

ipcMain.handle(IPC.PARKED_REMOUNT, async (_e, args: ParkedRemountArgs): Promise<void> => {
  await remountCell(args.partition, args.targetSlotIndex)
})

ipcMain.handle(IPC.PARKED_DESTROY, (_e, args: ParkedDestroyArgs): void => {
  parkedCells.delete(args.partition)
  sessionCredentials.delete(args.partition)
  pushParkedTray()
})

ipcMain.handle(IPC.CELL_LAUNCH, async (event, args: CellLaunchArgs): Promise<CellLaunchResult> => {
  if (!mainWindow) throw new Error('No main window')
  const { slotIndex, proxyLine, url, reuseSession = false } = args
  const proxy = parseProxyLine(proxyLine)

  // §4: fresh = new in-memory partition; reuse = persist: partition so session survives
  const partition = reuseSession ? `persist:cell-${slotIndex}` : `cell-${slotIndex}-${Date.now()}`
  const persistent = reuseSession
  const cellId = `cell-${slotIndex}`

  // Tear down existing cell if any
  const existing = activeCells.get(slotIndex)
  if (existing) {
    mainWindow.contentView.removeChildView(existing.view)
    existing.view.webContents.close()
    activeCells.delete(slotIndex)
    sessionCredentials.delete(existing.partition)
  }

  const ses = electronSession.fromPartition(partition)
  if (proxy.valid) {
    await ses.setProxy({ proxyRules: `${proxy.host}:${proxy.port}` })
    if (proxy.username && proxy.password) sessionCredentials.set(partition, { username: proxy.username, password: proxy.password })
  }

  const view = new WebContentsView({
    webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false },
  })
  const bounds = getCellViewBounds(slotIndex)
  if (bounds) view.setBounds(bounds)
  mainWindow.contentView.addChildView(view)

  const cell: ActiveCell = { view, partition, persistent, slotIndex, status: 'loading' }
  activeCells.set(slotIndex, cell)

  const wc = view.webContents
  const pushStatus = (status: ActiveCell['status']): void => {
    cell.status = status
    event.sender.send(IPC.CELL_STATUS_UPDATE, { cellId, status } as CellStatusUpdatePayload)
    pushGridState()
  }
  const nav = (): void => pushNavState(slotIndex, wc)
  wc.on('did-start-loading', nav); wc.on('did-stop-loading', nav)
  wc.on('did-finish-load', nav); wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav)
  wc.on('did-start-loading', () => pushStatus('loading'))
  wc.on('did-finish-load', () => pushStatus('live'))
  wc.on('did-fail-load', () => pushStatus('dead'))

  pushStatus('loading')
  wc.loadURL(url).catch(() => pushStatus('dead'))
  verifyProxy(slotIndex, ses)

  return { cellId }
})

ipcMain.handle(IPC.CELL_NAVIGATE_BACK, (_e, a: CellNavArgs): void => { activeCells.get(a.slotIndex)?.view.webContents.goBack() })
ipcMain.handle(IPC.CELL_NAVIGATE_FORWARD, (_e, a: CellNavArgs): void => { activeCells.get(a.slotIndex)?.view.webContents.goForward() })
ipcMain.handle(IPC.CELL_LOAD_URL, (_e, a: CellLoadUrlArgs): void => { activeCells.get(a.slotIndex)?.view.webContents.loadURL(a.url).catch(() => {}) })
ipcMain.handle(IPC.CELL_RELOAD, async (_e, args: CellReloadArgs): Promise<void> => {
  const cell = activeCells.get(args.slotIndex)
  if (!cell) return
  const wc = cell.view.webContents; const ses = wc.session
  switch (args.mode) {
    case 'normal': wc.reload(); break
    case 'hard': wc.reloadIgnoringCache(); break
    case 'hard-clear-cookies': await ses.clearStorageData({ storages: ['cookies'] }); wc.reloadIgnoringCache(); break
    case 'clear-all': await ses.clearStorageData({ storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'caches'] }); wc.reloadIgnoringCache(); break
  }
})

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
