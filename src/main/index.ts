import { app, BrowserWindow, ipcMain, WebContentsView, session as electronSession, dialog, Menu } from 'electron'
import type { WebContents, Session } from 'electron'
import { join } from 'path'
import { mkdir, writeFile, readFile } from 'fs/promises'
import { IPC } from '../shared/ipc'
import { parseProxyLine } from '../shared/proxyParser'
import { computeLayout, defaultWeights } from '../shared/layout'
import { CHROME_HEIGHT, CELL_CHROME_HEIGHT, DEFAULT_IP_ECHO_URL } from '../shared/constants'
import type {
  CellLaunchArgs, CellLaunchResult, CellStatusUpdatePayload,
  CellNavStatePayload, CellProxyVerifiedPayload, ProxyConfig,
  CellNavArgs, CellReloadArgs, CellLoadUrlArgs, CellCloseArgs,
  GridSetSizeArgs, GridStatePayload, CellInfo,
  PanelHeightArgs, SetIpEchoUrlArgs, VerifyCellArgs,
  ParkedCellInfo, ParkedTrayPayload, ParkedRemountArgs, ParkedDestroyArgs,
  SessionFile, CellState, StatsPayload, SetMobileEmulationArgs, MobileEmulationStatePayload,
} from '../shared/types'

// Mobile user-agent string used when emulation is enabled (§4)
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

const DEFAULT_COLS = 3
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
let mobileEmulation = false  // managed in M9

interface ActiveCell {
  view: WebContentsView
  partition: string
  persistent: boolean
  slotIndex: number
  status: CellStatusUpdatePayload['status']
  proxy?: ProxyConfig  // stored at launch so save can include it
}

interface ParkedCell {
  partition: string
  persistent: boolean
  originalSlotIndex: number
  lastUrl?: string
  proxy?: ProxyConfig
}

let mainWindow: BrowserWindow | null = null
const activeCells = new Map<number, ActiveCell>()
const parkedCells = new Map<string, ParkedCell>()
const sessionCredentials = new Map<string, { username: string; password: string }>()

// ── Sessions directory ────────────────────────────────────────────────────

function sessionsDir(): string {
  return join(app.getPath('userData'), 'sessions')
}

// ── Proxy auth ────────────────────────────────────────────────────────────

app.on('login', (event, webContents, _details, authInfo, callback) => {
  if (!authInfo.isProxy) return
  const ses = webContents.session
  for (const [partition, creds] of sessionCredentials) {
    if (electronSession.fromPartition(partition) === ses) {
      event.preventDefault(); callback(creds.username, creds.password); return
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
    const ip      = (data['ip']           ?? data['query']       ?? data['ipAddress']   ?? '') as string
    const country = (data['country_name'] ?? data['country']     ?? data['countryCode'] ?? data['country_code'] ?? '') as string
    const region  = (data['region']       ?? data['regionName']  ?? '') as string
    const city    = (data['city']         ?? '') as string
    // Format: "City, Region, Country"  (or subset if fields are missing)
    const geo = [city, region, country].filter(Boolean).join(', ')
    result = { slotIndex, ip, geo, dead: false }
  } catch {
    result = { slotIndex, ip: '', geo: '', dead: true }
  }
  mainWindow?.webContents.send(IPC.CELL_PROXY_VERIFIED, result)
}

// ── Layout ────────────────────────────────────────────────────────────────

function getSlotRects(): ReturnType<typeof computeLayout> {
  if (!mainWindow) return []
  const [w, h] = mainWindow.getContentSize()
  return computeLayout(columnWeights, rowWeights, gap, w, h - CHROME_HEIGHT - panelHeight)
}

function getCellViewBounds(slotIndex: number): Electron.Rectangle | null {
  const rects = getSlotRects()
  const rect = rects[slotIndex]
  if (!rect) return null
  return { x: rect.x, y: rect.y + CHROME_HEIGHT + panelHeight + CELL_CHROME_HEIGHT, width: rect.width, height: Math.max(0, rect.height - CELL_CHROME_HEIGHT) }
}

function layoutAllCells(): void {
  for (const cell of activeCells.values()) {
    const b = getCellViewBounds(cell.slotIndex); if (b) cell.view.setBounds(b)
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
    partition: p.partition, originalSlotIndex: p.originalSlotIndex,
    persistent: p.persistent, lastUrl: p.lastUrl,
  }))
  mainWindow?.webContents.send(IPC.PARKED_TRAY_UPDATE, { cells } as ParkedTrayPayload)
}

function pushNavState(slotIndex: number, wc: WebContents): void {
  mainWindow?.webContents.send(IPC.CELL_NAV_STATE, {
    slotIndex, url: wc.getURL(), canGoBack: wc.canGoBack(), canGoForward: wc.canGoForward(), isLoading: wc.isLoading(),
  } as CellNavStatePayload)
}

// ── Cell lifecycle helpers ────────────────────────────────────────────────

function parkCell(slotIndex: number): void {
  const cell = activeCells.get(slotIndex)
  if (!cell) return
  const lastUrl = cell.view.webContents.getURL()
  mainWindow?.contentView.removeChildView(cell.view)
  cell.view.webContents.close()
  parkedCells.set(cell.partition, {
    partition: cell.partition, persistent: cell.persistent,
    originalSlotIndex: slotIndex, lastUrl: lastUrl || undefined, proxy: cell.proxy,
  })
  activeCells.delete(slotIndex)
}

async function remountCell(partition: string, targetSlotIndex: number): Promise<void> {
  if (!mainWindow) return
  const parked = parkedCells.get(partition)
  if (!parked) return

  const ses = electronSession.fromPartition(partition)
  const view = new WebContentsView({ webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false } })
  const bounds = getCellViewBounds(targetSlotIndex)
  if (bounds) view.setBounds(bounds)
  mainWindow.contentView.addChildView(view)

  const cell: ActiveCell = { view, partition, persistent: parked.persistent, slotIndex: targetSlotIndex, status: 'loading', proxy: parked.proxy }
  activeCells.set(targetSlotIndex, cell)
  parkedCells.delete(partition)

  const wc = view.webContents
  const nav = (): void => pushNavState(targetSlotIndex, wc)
  wc.on('did-start-loading', nav); wc.on('did-stop-loading', nav)
  wc.on('did-finish-load', nav); wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav)
  wc.on('did-start-loading', () => { cell.status = 'loading'; pushGridState() })
  wc.on('did-finish-load', () => { cell.status = 'live'; pushGridState() })
  wc.on('did-fail-load', () => { cell.status = 'dead'; pushGridState() })

  if (mobileEmulation) applyMobileEmulation(wc, true)

  if (parked.lastUrl) {
    cell.status = 'loading'
    wc.loadURL(parked.lastUrl).catch(() => { cell.status = 'dead'; pushGridState() })
  } else {
    cell.status = 'idle'
  }
  pushGridState(); pushParkedTray()
}

function destroyAllActive(): void {
  for (const [, cell] of activeCells) {
    mainWindow?.contentView.removeChildView(cell.view)
    cell.view.webContents.close()
  }
  activeCells.clear()
}

// ── Mobile emulation ──────────────────────────────────────────────────────

// §4: mobile emulation — mobile UA + enableDeviceEmulation per cell webContents
function applyMobileEmulation(wc: WebContents, enabled: boolean): void {
  if (enabled) {
    wc.setUserAgent(MOBILE_UA)
    wc.enableDeviceEmulation({
      screenPosition: 'mobile',
      screenSize: { width: 390, height: 844 },   // iPhone 14 Pro
      viewPosition: { x: 0, y: 0 },
      screenScaleFactor: 0,
      viewSize: { width: 0, height: 0 },
      scale: 1,
    })
  } else {
    wc.setUserAgent('')
    wc.disableDeviceEmulation()
  }
}

function applyMobileEmulationToAll(enabled: boolean): void {
  for (const cell of activeCells.values()) {
    applyMobileEmulation(cell.view.webContents, enabled)
  }
}

// ── Stats polling ─────────────────────────────────────────────────────────

let statsIntervalId: ReturnType<typeof setInterval> | null = null

function startStatsPolling(): void {
  if (statsIntervalId) return
  statsIntervalId = setInterval(() => {
    const metrics = app.getAppMetrics()
    const cpuPercent = metrics.reduce((s, m) => s + m.cpu.percentCPUUsage, 0)
    const ramMb = metrics.reduce((s, m) => s + m.memory.workingSetSize, 0) / 1024
    mainWindow?.webContents.send(IPC.STATS_UPDATE, { cpuPercent, ramMb } as StatsPayload)
  }, 2000)
}

// ── Save / Load ───────────────────────────────────────────────────────────

async function saveSession(): Promise<void> {
  if (!mainWindow) return

  // Non-lossy warning if parked cells exist (§7)
  if (parkedCells.size > 0) {
    const n = parkedCells.size
    const resp = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      message: `${n} parked cell${n !== 1 ? 's' : ''} will be saved as parked. Continue?`,
      buttons: ['Continue', 'Cancel'],
      defaultId: 0, cancelId: 1,
    })
    if (resp === 1) return
  }

  const dir = sessionsDir()
  await mkdir(dir, { recursive: true })

  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Session',
    defaultPath: join(dir, 'session.json'),
    filters: [{ name: 'Panoptly Session', extensions: ['json'] }],
  })
  if (!filePath) return

  const cells: SessionFile['cells'] = [
    ...Array.from(activeCells.values()).map(c => ({
      id: `cell-${c.slotIndex}`,
      slotIndex: c.slotIndex,
      state: 'live' as CellState,
      partition: c.partition,
      persistent: c.persistent,
      proxy: c.proxy,
      url: c.view.webContents.getURL() || undefined,
    })),
    ...Array.from(parkedCells.values()).map(p => ({
      id: `cell-${p.originalSlotIndex}`,
      slotIndex: p.originalSlotIndex,
      state: 'parked' as CellState,
      partition: p.partition,
      persistent: p.persistent,
      proxy: p.proxy,
      url: p.lastUrl,
    })),
  ]

  const file: SessionFile = {
    version: 1,
    layout: { columnWeights, rowWeights, gap },
    mobileEmulation,
    cells,
  }

  await writeFile(filePath, JSON.stringify(file, null, 2), 'utf-8')
}

async function loadSession(): Promise<void> {
  if (!mainWindow) return

  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Load Session',
    defaultPath: sessionsDir(),
    filters: [{ name: 'Panoptly Session', extensions: ['json'] }],
    properties: ['openFile'],
  })
  if (!filePaths || filePaths.length === 0) return

  const raw = await readFile(filePaths[0], 'utf-8')
  const file = JSON.parse(raw) as SessionFile

  if (file.version !== 1) {
    dialog.showErrorBox('Load failed', 'Unsupported session file version.')
    return
  }

  // Destroy all current cells
  destroyAllActive()
  parkedCells.clear()
  sessionCredentials.clear()

  // Restore grid layout
  gridCols = file.layout.columnWeights.length
  gridRows = file.layout.rowWeights.length
  columnWeights = file.layout.columnWeights
  rowWeights = file.layout.rowWeights
  mobileEmulation = file.mobileEmulation

  // All saved cells come back as parked / dormant — never auto-navigated (§8)
  for (const c of file.cells) {
    if (c.state === 'empty') continue
    parkedCells.set(c.partition, {
      partition: c.partition,
      persistent: c.persistent,
      originalSlotIndex: c.slotIndex,
      lastUrl: c.url,
      proxy: c.proxy,
    })
    // Restore proxy credentials if available
    if (c.proxy?.username && c.proxy?.password) {
      sessionCredentials.set(c.partition, { username: c.proxy.username, password: c.proxy.password })
    }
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
  mainWindow.webContents.on('did-finish-load', () => {
    pushGridState(); pushParkedTray()
    mainWindow?.webContents.send(IPC.MOBILE_EMULATION_STATE, { enabled: mobileEmulation } as MobileEmulationStatePayload)
  })
  startStatsPolling()

  // Native menu bar with Help entry
  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        { label: 'Save Session', accelerator: 'CmdOrCtrl+S', click: () => saveSession() },
        { label: 'Load Session', accelerator: 'CmdOrCtrl+O', click: () => loadSession() },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'User Guide',
          accelerator: 'F1',
          click: () => mainWindow?.webContents.send('show-help'),
        },
      ],
    },
  ])
  Menu.setApplicationMenu(menu)
}

// ── IPC ───────────────────────────────────────────────────────────────────

ipcMain.handle(IPC.PING, () => 'pong from main')
// Renderer calls this on mount so it gets current state even if it missed the
// did-finish-load push (which fires before React effects register listeners).
ipcMain.handle(IPC.GET_GRID_STATE, (): GridStatePayload => buildGridState())
ipcMain.handle(IPC.SET_IP_ECHO_URL, (_e, a: SetIpEchoUrlArgs): void => { ipEchoUrl = a.url || DEFAULT_IP_ECHO_URL })
ipcMain.handle(IPC.VERIFY_CELL, async (_e, a: VerifyCellArgs): Promise<void> => {
  const cell = activeCells.get(a.slotIndex); if (cell) await verifyProxy(a.slotIndex, cell.view.webContents.session)
})
ipcMain.handle(IPC.PANEL_HEIGHT_CHANGE, (_e, a: PanelHeightArgs): void => {
  panelHeight = a.panelHeight; layoutAllCells(); pushGridState()
})
ipcMain.handle(IPC.SESSION_SAVE, async (): Promise<void> => { await saveSession() })
ipcMain.handle(IPC.SESSION_LOAD, async (): Promise<void> => { await loadSession() })

ipcMain.handle(IPC.SET_MOBILE_EMULATION, (_e, args: SetMobileEmulationArgs): void => {
  mobileEmulation = args.enabled
  applyMobileEmulationToAll(mobileEmulation)
  mainWindow?.webContents.send(IPC.MOBILE_EMULATION_STATE, { enabled: mobileEmulation } as MobileEmulationStatePayload)
})

ipcMain.handle(IPC.CELL_CLOSE, (_e, a: CellCloseArgs): void => {
  const cell = activeCells.get(a.slotIndex); if (!cell) return
  mainWindow?.contentView.removeChildView(cell.view)
  cell.view.webContents.close(); activeCells.delete(a.slotIndex)
  sessionCredentials.delete(cell.partition); pushGridState(); pushParkedTray()
})

ipcMain.handle(IPC.GRID_SET_SIZE, (_e, args: GridSetSizeArgs): void => {
  const newCols = Math.max(1, Math.min(args.cols, 30))
  const newRows = Math.max(1, Math.min(args.rows, 20))
  const newSlotCount = newCols * newRows
  const oldSlotCount = gridCols * gridRows

  if (newSlotCount < oldSlotCount) {
    for (const slotIndex of Array.from(activeCells.keys())) { if (slotIndex >= newSlotCount) parkCell(slotIndex) }
  }

  gridCols = newCols; gridRows = newRows
  columnWeights = defaultWeights(newCols); rowWeights = defaultWeights(newRows)
  layoutAllCells()

  if (newSlotCount > oldSlotCount) {
    const remountPromises: Promise<void>[] = []
    for (const [partition, parked] of parkedCells) {
      if (parked.originalSlotIndex < newSlotCount && !activeCells.has(parked.originalSlotIndex))
        remountPromises.push(remountCell(partition, parked.originalSlotIndex))
    }
    Promise.all(remountPromises).then(() => { pushGridState(); pushParkedTray() }); return
  }
  pushGridState(); pushParkedTray()
})

ipcMain.handle(IPC.PARKED_REMOUNT, async (_e, a: ParkedRemountArgs): Promise<void> => { await remountCell(a.partition, a.targetSlotIndex) })
ipcMain.handle(IPC.PARKED_DESTROY, (_e, a: ParkedDestroyArgs): void => { parkedCells.delete(a.partition); sessionCredentials.delete(a.partition); pushParkedTray() })

ipcMain.handle(IPC.CELL_LAUNCH, async (event, args: CellLaunchArgs): Promise<CellLaunchResult> => {
  if (!mainWindow) throw new Error('No main window')
  const { slotIndex, proxyLine, url, reuseSession = false } = args
  const proxy = parseProxyLine(proxyLine)
  const partition = reuseSession ? `persist:cell-${slotIndex}` : `cell-${slotIndex}-${Date.now()}`
  const cellId = `cell-${slotIndex}`

  const existing = activeCells.get(slotIndex)
  if (existing) {
    mainWindow.contentView.removeChildView(existing.view); existing.view.webContents.close()
    activeCells.delete(slotIndex); sessionCredentials.delete(existing.partition)
  }

  const ses = electronSession.fromPartition(partition)
  if (proxy.valid) {
    await ses.setProxy({ proxyRules: `${proxy.host}:${proxy.port}` })
    if (proxy.username && proxy.password) sessionCredentials.set(partition, { username: proxy.username, password: proxy.password })
  }

  const view = new WebContentsView({ webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false } })
  const bounds = getCellViewBounds(slotIndex)
  if (bounds) view.setBounds(bounds)
  mainWindow.contentView.addChildView(view)

  const cell: ActiveCell = { view, partition, persistent: reuseSession, slotIndex, status: 'loading', proxy: proxy.valid ? proxy : undefined }
  activeCells.set(slotIndex, cell)

  const wc = view.webContents
  const pushStatus = (status: ActiveCell['status']): void => {
    cell.status = status; event.sender.send(IPC.CELL_STATUS_UPDATE, { cellId, status } as CellStatusUpdatePayload); pushGridState()
  }
  const nav = (): void => pushNavState(slotIndex, wc)
  wc.on('did-start-loading', nav); wc.on('did-stop-loading', nav)
  wc.on('did-finish-load', nav); wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav)
  wc.on('did-start-loading', () => pushStatus('loading'))
  wc.on('did-finish-load', () => pushStatus('live'))
  wc.on('did-fail-load', () => pushStatus('dead'))

  // Apply mobile emulation to this cell if the global toggle is on (§4)
  if (mobileEmulation) applyMobileEmulation(wc, true)

  pushStatus('loading'); wc.loadURL(url).catch(() => pushStatus('dead'))
  verifyProxy(slotIndex, ses)
  return { cellId }
})

ipcMain.handle(IPC.CELL_NAVIGATE_BACK, (_e, a: CellNavArgs): void => { activeCells.get(a.slotIndex)?.view.webContents.goBack() })
ipcMain.handle(IPC.CELL_NAVIGATE_FORWARD, (_e, a: CellNavArgs): void => { activeCells.get(a.slotIndex)?.view.webContents.goForward() })
ipcMain.handle(IPC.CELL_LOAD_URL, (_e, a: CellLoadUrlArgs): void => { activeCells.get(a.slotIndex)?.view.webContents.loadURL(a.url).catch(() => {}) })
ipcMain.handle(IPC.CELL_RELOAD, async (_e, args: CellReloadArgs): Promise<void> => {
  const cell = activeCells.get(args.slotIndex); if (!cell) return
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
