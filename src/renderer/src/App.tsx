import React, {useEffect, useState, useCallback, useRef, useMemo} from 'react';
import styles from './app.module.css';
import {toast, PanoptlyToaster} from './toast/Toaster';
import {SettingsDialog} from './surfaces/SettingsDialog';
import {HelpDialog} from './surfaces/HelpDialog';
import {type ThemeMode} from './theme/tokens';
import {computeGridLayout} from '../../shared/layout';
import {densityVars} from '../../shared/density';
import {
    CHROME_HEIGHT,
    CONFIG_PANEL_HEIGHT,
    DEFAULT_GRID_GAP,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
    DEFAULT_IP_ECHO_URL,
    DEFAULT_APP_SETTINGS,
    SIDEBAR_COLLAPSED_WIDTH,
    STATUS_BAR_HEIGHT,
    BULK_BAR_HEIGHT,
    GOV_PANEL_HEIGHT,
} from '../../shared/constants';
import {useCellOverlay} from './hooks/useCellOverlay';
import {CellTile} from './cells/CellTile';
import {GridResizers} from './cells/GridResizers';
import {
    getViewMode,
    setViewMode as persistViewMode,
    getSplitRatio,
    setSplitRatio as persistSplitRatio,
    clampSplitRatio,
    SPLIT_RATIO_MIN,
    SPLIT_RATIO_MAX,
    getRailWidth,
    setRailWidth as persistRailWidth,
    clampRailWidth,
    RAIL_WIDTH_MIN,
    RAIL_WIDTH_MAX,
    getInspectorWidth,
    setInspectorWidth as persistInspectorWidth,
    clampInspectorWidth,
    INSPECTOR_WIDTH_MIN,
    INSPECTOR_WIDTH_MAX,
    getGridSizing,
    setGridSizing as persistGridSizing,
    type GridSizingPref,
    type ViewMode,
    getPanelHeight,
    setPanelHeight as persistPanelHeight,
    getLastGrid,
    setLastGrid,
    pushRecentUrl,
    getTableColumns,
    setTableColumns as persistTableColumns,
    getViewportWidth,
    setViewportWidth as persistViewportWidth,
    getLocationId,
    setLocationId as persistLocationId,
    getSavedLaunchUrl,
    persistLaunchUrl,
    getSavedProxyText,
    persistProxyText,
    type TableColumnPrefs,
} from './lib/uiState';
import {
    OPTIONAL_COLUMNS,
    seedTableColumnPrefs,
    defaultTableColumnPrefs,
} from './config/tableColumns';
import {gridForCount, parseLines, hasUsableProxy, type ImportRow, type ImportOptions} from './lib/launchPlan';
import {countProxyDead, countCrashed} from './lib/cellStatus';
import {startupNoticeToasts} from './lib/startupNotices';
import {ImportSheet} from './surfaces/ImportSheet';
import {StarterDialog} from './surfaces/StarterDialog';
import {MissingCredsDialog} from './surfaces/MissingCredsDialog';
import {ExportWorkspaceDialog} from './surfaces/ExportWorkspaceDialog';
import {ExportResultsDialog} from './surfaces/ExportResultsDialog';
import {ALL_RESULT_COLUMNS, type ResultsExportSpec} from './lib/exportData';
import {COPY_IPS_TOKEN} from '../../shared/menuCommands';
import type {ProxyCredNeed} from '../../shared/types';
import ConfigPanel from './ConfigPanel';
import {WorkspaceRail, RailReopenButton} from './shell/WorkspaceRail';
import {Inspector, InspectorReopenButton} from './shell/Inspector';
import {BottomStatusBar} from './shell/BottomStatusBar';
import {BulkActionBar, type SelectPick} from './shell/BulkActionBar';
import {TableView} from './table/TableView';
import {EMPTY_FILTER, type TableFilter} from './table/filter';
import {findLocation} from '../../shared/locations';
import {AppShell} from './shell/AppShell';
import {buildSearchRows} from './shell/searchCells';
import type {RowEntry, ExportFormat} from './ConfigPanel';
import type {
    GridStatePayload,
    CellInfo,
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    ParkedCellInfo,
    StatsPayload,
    AppSettings,
    EmulationMode,
    MirrorStatePayload,
    CellLabelMode,
} from '../../shared/types';

const DEFAULT_COLS = 3;
const DEFAULT_ROWS = 2;


function useWindowSize(): {width: number; height: number} {
    const [size, setSize] = useState({
        width: window.innerWidth,
        height: window.innerHeight,
    });
    useEffect(() => {
        const h = (): void =>
            setSize({width: window.innerWidth, height: window.innerHeight});
        window.addEventListener('resize', h);
        return () => window.removeEventListener('resize', h);
    }, []);
    return size;
}

interface AppProps {
    themeMode: ThemeMode;
    onToggleTheme: () => void;
}

export default function App({themeMode, onToggleTheme}: AppProps): JSX.Element {
    const {width, height} = useWindowSize();
    const [gridState, setGridState] = useState<GridStatePayload>({
        rows: DEFAULT_ROWS,
        cols: DEFAULT_COLS,
        gap: DEFAULT_GRID_GAP,
        cells: [],
    });
    // Launch-bar state is persisted (uiState) so an accidental close keeps the
    // current proxies + URL — they come back on next launch (see effects below).
    const [proxyText, setProxyText] = useState(() => getSavedProxyText());
    const [importOpen, setImportOpen] = useState(false);
    // launchUrl is the per-slot click-to-launch URL (idle cell → launch); the
    // Import sheet owns multi-cell launches. No toolbar editor for it now, so it
    // keeps its persisted/default value.
    const [launchUrl] = useState(() => getSavedLaunchUrl('https://example.com'));
    const [navStates, setNavStates] = useState<
        Map<number, CellNavStatePayload>
    >(new Map());
    const [proxyVerified, setProxyVerified] = useState<
        Map<number, CellProxyVerifiedPayload>
    >(new Map());
    const [parkedCells, setParkedCells] = useState<ParkedCellInfo[]>([]);
    // Restore the last view mode (Grid / Split / Table). Defaults to Table — the
    // dense roster is the primary workflow entry point; the first-run effect
    // below flips a brand-new user onto the Grid. Split shows the table pane over
    // the live grid, divided by a draggable bar (splitRatio = the table's share).
    const [viewMode, setViewMode] = useState<ViewMode>(() => getViewMode('table'));
    const [splitRatio, setSplitRatio] = useState<number>(() => getSplitRatio());
    const tableOpen = viewMode === 'table';
    const splitOpen = viewMode === 'split';
    // The table pane (the panel inset) is rendered in both Table and Split modes.
    const panelVisible = tableOpen || splitOpen;
    // Split geometry: the table pane takes `splitRatio` of the content area. The
    // grid auto-confines to the remainder because the main process subtracts the
    // same panelHeight from the native cell bounds (getSlotRects) — no separate
    // channel needed. In Table mode the pane fills the whole area (cells hidden).
    const splitAvailHeight = Math.max(0, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT);
    const splitTablePaneHeight = splitOpen
        ? Math.round(splitAvailHeight * splitRatio)
        : 0;
    const [stats, setStats] = useState<StatsPayload>({cpuPercent: 0, ramMb: 0});
    // Per-cell RAM/CPU, keyed by slot index (for the optional table stat columns).
    const [cellStats, setCellStats] = useState<Map<number, {ramMb: number; cpuPercent: number}>>(new Map());
    // Config-table column prefs (visibility/width/order). Owned here so the
    // View ▸ Table menu and the table edit the same state; persisted (debounced).
    const [tableColumns, setTableColumns] = useState<TableColumnPrefs>(() =>
        seedTableColumnPrefs(getTableColumns()),
    );
    useEffect(() => {
        const t = setTimeout(() => persistTableColumns(tableColumns), 200);
        return () => clearTimeout(t);
    }, [tableColumns]);
    const columnToggles = useMemo(
        () =>
            OPTIONAL_COLUMNS.map((c) => ({
                id: c.id,
                label: c.label,
                visible: !tableColumns.hidden.includes(c.id),
            })),
        [tableColumns.hidden],
    );
    const toggleTableColumn = useCallback((id: string): void => {
        setTableColumns((p) => ({
            ...p,
            hidden: p.hidden.includes(id)
                ? p.hidden.filter((x) => x !== id)
                : [...p.hidden, id],
        }));
    }, []);
    const resetTableColumns = useCallback((): void => {
        setTableColumns(defaultTableColumnPrefs());
    }, []);
    const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
    const [chromeVisible, setChromeVisible] = useState(true);
    const [isMaximized, setIsMaximized] = useState(false);
    const [showProxyLabels, setShowProxyLabels] = useState(false);
    // D4 — what each cell's chrome emphasizes (View ▸ Cell label). Runtime toggle
    // like Proxy Labels; 'both' is the zero-config default.
    const [cellLabel, setCellLabel] = useState<CellLabelMode>('both');
    const [emulationMode, setEmulationMode] = useState<EmulationMode>('off');
    // Global viewport-emulation width (M12). 0 = auto. Main is the source of
    // truth at runtime; we persist locally and re-push the saved value on mount.
    const [viewportWidth, setViewportWidth] = useState<number>(() => getViewportWidth());
    // Global location override (M8). null = off. Main is runtime source of truth.
    const [locationId, setLocationId] = useState<string | null>(() => getLocationId());
    const [soloedSlot, setSoloedSlot] = useState<number | null>(null);
    // C12 — roving grid focus: which cell the keyboard arrow-nav currently targets.
    const [focusedSlot, setFocusedSlot] = useState(0);
    // Mirror / Co-pilot mode (Phase M) — transient mode state mirrored from main.
    const [mirror, setMirror] = useState<MirrorStatePayload>({
        enabled: false,
        leaderSlot: null,
    });
    // Per-column / per-row weights for resizable cells (uniform by default).
    const [colWeights, setColWeights] = useState<number[]>(() => Array(DEFAULT_COLS).fill(1));
    const [rowWeights, setRowWeights] = useState<number[]>(() => Array(DEFAULT_ROWS).fill(1));
    // Reset weights to uniform whenever the grid dimensions change (main does
    // the same on resize, so the two layouts stay in sync).
    useEffect(() => {
        setColWeights(Array(gridState.cols).fill(1));
        setRowWeights(Array(gridState.rows).fill(1));
        // A new grid size can leave the fixed-mode scroll out of range — reset it.
        setGridScroll({left: 0, top: 0});
        void window.panoptly.grid.setScroll(0, 0);
    }, [gridState.cols, gridState.rows]);
    const [settingsOpen, setSettingsOpen] = useState(false);
    // C22 — which Settings tab to open on (deep-link from the Parked tray → Performance).
    const [settingsTab, setSettingsTab] = useState<'general' | 'performance'>('general');
    const [helpOpen, setHelpOpen] = useState(false);
    const [starterOpen, setStarterOpen] = useState(false);
    const [exportWsOpen, setExportWsOpen] = useState(false);
    const [exportResultsOpen, setExportResultsOpen] = useState(false);
    const [credNeeds, setCredNeeds] = useState<ProxyCredNeed[]>([]);
    // N23 — no OS credential store on this machine; surfaced in the missing-creds
    // dialog (where re-entered passwords would otherwise silently fail to persist).
    const [credStoreUnavailable, setCredStoreUnavailable] = useState(false);
    const [railCollapsed, setRailCollapsed] = useState(false);
    const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
    // Drag-resizable side-panel widths (owner request; design fixes them, so we
    // clamp + persist — see DR-15). Collapsed overrides these to the 26px strip.
    const [railSize, setRailSize] = useState<number>(() => getRailWidth());
    const [inspectorSize, setInspectorSize] = useState<number>(() => getInspectorWidth());
    // Grid sizing mode (the ⛶ menu) + transient scroll offset for the fixed modes.
    const [gridSizing, setGridSizingState] = useState<GridSizingPref>(() => getGridSizing());
    const [gridScroll, setGridScroll] = useState<{left: number; top: number}>({left: 0, top: 0});
    // Push the persisted sizing to main once on mount so native bounds match.
    useEffect(() => {
        void window.panoptly.grid.setSizing(gridSizing.mode, gridSizing.cellW, gridSizing.cellH);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const applyGridSizing = useCallback((next: GridSizingPref): void => {
        setGridSizingState(next);
        persistGridSizing(next);
        setGridScroll({left: 0, top: 0});
        void window.panoptly.grid.setSizing(next.mode, next.cellW, next.cellH);
        void window.panoptly.grid.setScroll(0, 0);
    }, []);
    // Memory-governor detail panel — expands inline above the status row (the
    // status bar "grows"), reserving a bottom inset so cells move up, not under.
    const [govExpanded, setGovExpanded] = useState(false);
    // Grid select mode (▤ Select): multi-select cells (accent ring, no checkbox)
    // + the bulk-action bar. Grid-view only; the table has its own row selection.
    const [selectMode, setSelectMode] = useState(false);
    const [selectedSlots, setSelectedSlots] = useState<Set<number>>(new Set());
    const [selectPick, setSelectPick] = useState<SelectPick | null>(null);
    const selectModeRef = useRef(false);
    useEffect(() => {
        selectModeRef.current = selectMode;
    }, [selectMode]);
    // Report the rail + inspector + bulk-bar footprints so the main process insets
    // the native cell views (they must never sit under a panel or the bulk bar).
    useEffect(() => {
        const left = railCollapsed ? SIDEBAR_COLLAPSED_WIDTH : railSize;
        const right = inspectorCollapsed ? SIDEBAR_COLLAPSED_WIDTH : inspectorSize;
        const bottom = (selectMode ? BULK_BAR_HEIGHT : 0) + (govExpanded ? GOV_PANEL_HEIGHT : 0);
        void window.panoptly.layout.setSideInsets({left, right, bottom});
    }, [railCollapsed, inspectorCollapsed, railSize, inspectorSize, selectMode, govExpanded]);
    const [workspaceName, setWorkspaceName] = useState('Untitled');
    const [filterText, setFilterText] = useState('');
    // The live-search query has been committed (Enter) → the scope bar shows a
    // `⌕ N of M` chip. Editing the text to empty (or clearing) drops the chip.
    const [searchCommitted, setSearchCommitted] = useState(false);
    const onFilterText = useCallback((v: string): void => {
        setFilterText(v);
        if (v.trim() === '') setSearchCommitted(false);
    }, []);
    const clearSearch = useCallback((): void => {
        setFilterText('');
        setSearchCommitted(false);
    }, []);
    // Select a search result: focus the cell (drives the inspector) and scroll
    // its grid tile into view (no-op when the tile isn't rendered, e.g. Table).
    const onSearchSelect = useCallback((slot: number): void => {
        setFocusedSlot(slot);
        requestAnimationFrame(() => {
            document
                .querySelector(`[data-testid="cell-tile"][data-slot="${slot}"]`)
                ?.scrollIntoView({block: 'nearest', inline: 'nearest'});
        });
    }, []);
    const [tableFilter, setTableFilter] = useState<TableFilter>(EMPTY_FILTER);
    const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
    useEffect(() => {
        void window.panoptly.settings.getAll().then((s) => {
            setAppSettings(s);
            // First ever launch: open on the grid (panel closed) and let the
            // empty-grid hint guide the user to the Launch button — NO auto-modal.
            // (Matches the prototype, whose firstRun starts false; the starter
            // stays summonable from the workspace menu's "New session".) Mark seen
            // so this one-time setup runs once.
            if (!s.onboardingSeen) {
                setViewMode('grid');
                persistViewMode('grid');
                window.panoptly.panel.setHeight(0);
                setAppSettings((p) => ({...p, onboardingSeen: true}));
                void window.panoptly.settings.set({onboardingSeen: true});
            }
        });
    }, []);
    const overlayPresets = useCellOverlay();
    type MenuId = 'file' | 'edit' | 'grid' | 'view' | 'help'
    const [openMenu, setOpenMenu] = useState<MenuId | null>(null)
    // "Engaged" = the user clicked a menu and the menu bar is now in active mode,
    // where hovering a sibling trigger switches to it. A ref (not state) so it
    // survives the brief gap while one menu closes and the next opens.
    const menuEngagedRef = useRef(false)
    // #19 — show the "launched without a proxy" warning at most once per session.
    const noProxyWarnedRef = useRef(false)
    const switchMenu = useCallback((id: MenuId) => {
        if (menuEngagedRef.current) setOpenMenu(id)
    }, [])
    const onMenuOpenChange = useCallback((id: MenuId, open: boolean) => {
        if (open) {
            menuEngagedRef.current = true
            setOpenMenu(id)
        } else {
            // Only disengage if THIS menu closed and nothing else took over
            // (a hover-switch will have already set openMenu to the new id).
            setOpenMenu((cur) => {
                if (cur === id) {
                    menuEngagedRef.current = false
                    return null
                }
                return cur
            })
        }
    }, [])
    const [panelHeightOverride, setPanelHeightOverride] = useState<
        number | null
    >(() => getPanelHeight());
    const dragRef = useRef<{startY: number; startH: number} | null>(null);

    // ── IPC subscriptions ──────────────────────────────────────────────────

    useEffect(() => {
        window.panoptly.window.isMaximized().then(setIsMaximized);
        return window.panoptly.on.windowMaximizedChange(setIsMaximized);
    }, []);

    useEffect(
        () =>
            window.panoptly.on.chromeVisibleChange((d) =>
                setChromeVisible(d.visible),
            ),
        [],
    );

    useEffect(
        () =>
            window.panoptly.on.emulationMode((d) =>
                setEmulationMode(d.mode),
            ),
        [],
    );

    // Viewport: keep local state in sync with main's pushes, and persist.
    useEffect(
        () =>
            window.panoptly.on.viewportState((d) => {
                setViewportWidth(d.width);
                persistViewportWidth(d.width);
            }),
        [],
    );
    // Re-apply the persisted viewport to main on mount (main defaults to auto).
    useEffect(() => {
        const w = getViewportWidth();
        if (w > 0) void window.panoptly.settings.setViewportWidth(w);
    }, []);
    const onSetViewportWidth = useCallback((w: number): void => {
        void window.panoptly.settings.setViewportWidth(w);
    }, []);

    // Location: sync with main's pushes + persist; re-apply persisted on mount.
    useEffect(
        () =>
            window.panoptly.on.locationState((d) => {
                setLocationId(d.locationId);
                persistLocationId(d.locationId);
            }),
        [],
    );
    useEffect(() => {
        const id = getLocationId();
        if (id) void window.panoptly.settings.setLocation(id);
    }, []);
    const onSetLocation = useCallback((id: string | null): void => {
        void window.panoptly.settings.setLocation(id);
    }, []);

    // Persist the launch bar so the current proxies + URL survive an accidental
    // close and come back on next launch (alongside the M19 grid auto-restore).
    useEffect(() => persistLaunchUrl(launchUrl), [launchUrl]);
    useEffect(() => persistProxyText(proxyText), [proxyText]);

    // Mirror / Co-pilot mode (Phase M): main owns the truth; we reflect it.
    useEffect(
        () => window.panoptly.on.mirrorState((d) => setMirror(d)),
        [],
    );
    const onToggleMirror = useCallback((): void => {
        void window.panoptly.mirror.setMode(!mirror.enabled);
    }, [mirror.enabled]);
    const onMakeLeader = useCallback((slot: number): void => {
        void window.panoptly.mirror.setLeader(slot);
    }, []);

    useEffect(
        () =>
            window.panoptly.on.cellSoloState((d) =>
                setSoloedSlot(d.slotIndex),
            ),
        [],
    );

    // N40 — Esc exits the expanded (solo) cell, so you don't have to hunt the ⋯
    // overflow menu for "Exit expanded view".
    useEffect(() => {
        if (soloedSlot === null) return;
        const onKey = (e: KeyboardEvent): void => {
            if (e.key === 'Escape') void window.panoptly.cell.solo(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [soloedSlot]);

    // C12 / N25 — arrow-key navigation between grid cells (roving tabindex). The
    // handler is given to every tile; functional setState keeps it stable.
    const totalGridSlots = gridState.rows * gridState.cols;
    const handleCellKeyDown = useCallback((e: React.KeyboardEvent): void => {
        const cols = gridState.cols;
        const total = gridState.rows * gridState.cols;
        const move: Record<string, (s: number) => number> = {
            ArrowRight: (s) => s + 1,
            ArrowLeft: (s) => s - 1,
            ArrowDown: (s) => s + cols,
            ArrowUp: (s) => s - cols,
            Home: () => 0,
            End: () => total - 1,
        };
        const fn = move[e.key];
        if (!fn) return;
        e.preventDefault();
        setFocusedSlot((s) => { const n = fn(s); return n >= 0 && n < total ? n : s; });
    }, [gridState.rows, gridState.cols]);

    // Keep the roving focus in range if the grid shrinks.
    useEffect(() => {
        setFocusedSlot((s) => (s >= totalGridSlots ? Math.max(0, totalGridSlots - 1) : s));
    }, [totalGridSlots]);

    // C12 / N25 — Alt+1–9 focuses a cell directly. (Verify/Reload-all keep their
    // native Cells-menu accelerators; Mute-all gets one on the Cells menu below.)
    useEffect(() => {
        const onKey = (e: KeyboardEvent): void => {
            if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
                const n = parseInt(e.key, 10) - 1;
                if (n < gridState.rows * gridState.cols) { setFocusedSlot(n); e.preventDefault(); }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [gridState.rows, gridState.cols]);

    useEffect(
        () => window.panoptly.on.cellHover((d) => setHoveredSlot(d.slotIndex)),
        [],
    );

    const openSettings = useCallback(async () => {
        await window.panoptly.hideCells();
        setSettingsTab('general'); // the gear always opens on General
        setSettingsOpen(true);
    }, []);

    const closeSettings = useCallback(() => {
        setSettingsOpen(false);
        void window.panoptly.showCells();
    }, []);

    useEffect(
        () => window.panoptly.on.showSettings(() => { void openSettings(); }),
        [openSettings],
    );

    // Help opens in-app (was a separate native window). Hide the native cell
    // views first so the modal isn't occluded — same treatment as Settings.
    const openHelp = useCallback(async () => {
        await window.panoptly.hideCells();
        setHelpOpen(true);
    }, []);

    const closeHelp = useCallback(() => {
        setHelpOpen(false);
        void window.panoptly.showCells();
    }, []);

    useEffect(
        () => window.panoptly.on.showHelp(() => { void openHelp(); }),
        [openHelp],
    );

    // Hide native WebContentsViews while any top-bar menu is open.
    // Switching between menus keeps anyMenuOpen=true so there's no flicker.
    const anyMenuOpen = openMenu !== null;
    useEffect(() => {
        if (!anyMenuOpen) return;
        void window.panoptly.hideCells();
        return () => { void window.panoptly.showCells(); };
    }, [anyMenuOpen]);

    useEffect(
        () =>
            window.panoptly.on.toggleProxyLabels(() =>
                setShowProxyLabels((show) => !show),
            ),
        [],
    );

    useEffect(() => {
        window.panoptly.getGridState().then((d) => {
            setGridState(d);
        });
        return window.panoptly.on.gridStateUpdate((d) => {
            setGridState(d);
        });
    }, []);

    useEffect(
        () =>
            window.panoptly.on.cellNavState((d) => {
                setNavStates((prev) => new Map(prev).set(d.slotIndex, d));
            }),
        [],
    );

    useEffect(
        () =>
            window.panoptly.on.cellProxyVerified((d) => {
                setProxyVerified((prev) => new Map(prev).set(d.slotIndex, d));
            }),
        [],
    );

    // A press anywhere in a cell (incl. its native body, reported by the cell
    // agent) selects that cell for the inspector.
    // A cell-body click arrives via the agent. In select mode it toggles the
    // cell's selection; otherwise it focuses the cell for the inspector.
    useEffect(
        () =>
            window.panoptly.on.cellSelected((slot) => {
                if (selectModeRef.current) {
                    setSelectPick(null);
                    setSelectedSlots((prev) => {
                        const next = new Set(prev);
                        if (next.has(slot)) next.delete(slot);
                        else next.add(slot);
                        return next;
                    });
                } else {
                    setFocusedSlot(slot);
                }
            }),
        [],
    );

    // Keep the main process's cell inset in sync. Table: full-height panel (native
    // cells pushed off-screen and detached). Split: panel = the table pane height,
    // so the native grid auto-confines to the area below it. Grid: 0. Tracks window
    // height so the split stays proportional and the table stays off-screen on resize.
    useEffect(() => {
        const h = tableOpen
            ? Math.max(0, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT)
            : splitOpen
              ? splitTablePaneHeight
              : 0;
        window.panoptly.panel.setHeight(h);
    }, [tableOpen, splitOpen, splitTablePaneHeight, height]);

    // Native cell WebContentsViews always composite above the DOM, so in Table
    // view they paint over the table. The full-height panel inset alone doesn't
    // reliably hide them (Electron can keep a view's prior bounds on a 0-height
    // setBounds), so detach them outright while the table is shown — the same
    // reference-counted hide/show overlays use, paired via cleanup so returning
    // to the grid restores them. Ref-counting nests safely with overlay hides.
    // Only Table mode hides the native cells (the full-area table can't be
    // occluded by them). Split keeps the cells live — they're the bottom pane.
    useEffect(() => {
        if (!tableOpen) return;
        void window.panoptly.hideCells();
        return () => void window.panoptly.showCells();
    }, [tableOpen]);

    useEffect(
        () =>
            window.panoptly.on.parkedTrayUpdate((d) => setParkedCells(d.cells)),
        [],
    );
    useEffect(() => window.panoptly.on.statsUpdate((d) => setStats(d)), []);
    // D6 — RAM-usage alert. Phase 2 auto-park sends the same channel with a flag.
    useEffect(() => window.panoptly.on.memWarning((d) => {
        if (d.autoParked) {
            toast.warning(
                `Memory governor parked a cell to ease memory pressure (${(d.ramMb / 1024).toFixed(1)} GB). Restore it from the parked tray when ready.`,
            );
        } else {
            toast.warning(
                `High memory use: ${(d.ramMb / 1024).toFixed(1)} GB (past your ${(d.thresholdMb / 1024).toFixed(1)} GB warning). Consider parking some cells.`,
            );
        }
    }), []);
    useEffect(
        () =>
            window.panoptly.on.cellStatsUpdate((d) =>
                setCellStats(
                    new Map(d.stats.map((s) => [s.slotIndex, {ramMb: s.ramMb, cpuPercent: s.cpuPercent}])),
                ),
            ),
        [],
    );
    // A — after any restore (Open Workspace / Ctrl+O / reopen named / auto-restore),
    // main reports proxies whose password isn't on this machine (a shared file);
    // prompt to re-enter them.
    useEffect(
        () => window.panoptly.on.proxyMissingCreds((needs) => setCredNeeds(needs)),
        [],
    );

    // N23 — surface otherwise-silent boot conditions: a settings file that was
    // reset because it couldn't be read (a one-time startup toast), and a missing
    // OS credential store (held in state and shown contextually in the
    // missing-creds dialog, not as a blocking startup toast).
    useEffect(() => {
        window.panoptly
            .getStartupNotices()
            .then((n) => {
                setCredStoreUnavailable(n.credStoreUnavailable);
                for (const t of startupNoticeToasts(n))
                    toast[t.kind](
                        t.message,
                        t.description ? {description: t.description} : undefined,
                    );
            })
            .catch(() => {});
    }, []);

    // ── Derived state ──────────────────────────────────────────────────────

    // Memoized — gridState.cells only changes on GRID_STATE_UPDATE, not on hover/resize
    const cellMap = useMemo(
        () =>
            new Map<number, CellInfo>(
                gridState.cells.map((c) => [c.slotIndex, c]),
            ),
        [gridState.cells],
    );
    const occupiedSlots = new Set(
        Array.from(cellMap.values())
            .filter((c) => c.state === 'live')
            .map((c) => c.slotIndex),
    );

    // Searchable rows for the toolbar live-search dropdown (active cells only).
    const searchCells = useMemo(
        () => buildSearchRows(gridState.cells, navStates, proxyVerified),
        [gridState.cells, navStates, proxyVerified],
    );

    // Status summary counts — derived from the authoritative grid state, which
    // main pushes on every status change (including park/restore). Only count
    // slots with an active WebContentsView (state === 'live').
    const liveCells = [...cellMap.values()].filter((c) => c.state === 'live');
    const statusCounts = {
        live: liveCells.filter((c) => c.status === 'live').length,
        loading: liveCells.filter((c) => c.status === 'loading').length,
        // Idle = grid slots with no active session (design's gray "idle" count).
        idle: Math.max(0, gridState.rows * gridState.cols - liveCells.length),
        dead: liveCells.filter((c) => c.status === 'dead' || c.status === 'error')
            .length,
        // M4 — a crashed renderer is its own headline (distinct from a failed
        // load); a crashed cell keeps state='live' but status='crashed'.
        crashed: countCrashed(liveCells),
        // #14 — proxy-health is its own signal, not folded into browser-load.
        proxyDead: countProxyDead(liveCells, proxyVerified),
        // Dormant cells set aside in the rail (design's "⏸ N parked").
        parked: parkedCells.length,
    };
    // #23 — drives the always-visible bulk Mute toggle in the toolbar.
    const anyMuted = liveCells.some((c) => c.muted);

    // ── Actions ────────────────────────────────────────────────────────────

    // Imperative grid resize used by the shell (SpinButtons, presets, menu).
    // Clamps to valid bounds and pushes to the main process.
    const setGridSize = useCallback((rows: number, cols: number): void => {
        const r = Math.max(1, Math.min(rows || DEFAULT_ROWS, 20));
        const c = Math.max(1, Math.min(cols || DEFAULT_COLS, 30));
        window.panoptly.grid.setSize(r, c);
        setLastGrid(r, c);
    }, []);

    // Restore the last grid size on mount (takes precedence over the default).
    useEffect(() => {
        const g = getLastGrid();
        if (g) setGridSize(g.rows, g.cols);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Auto-restore (M19 / #13): pull the auto-saved last session (main returns
    // null when the setting is off) and bring its cells back **parked / dormant**
    // — nothing auto-navigates or spends proxy bandwidth on startup. This matches
    // manual Load Session and the documented promise; the user remounts the cells
    // they want from the parked tray. Routed through restoreSessionFile in main
    // (session.restore), which sets the grid + parks every cell.
    // Guarded by sessionStorage so a dev HMR reload doesn't re-restore.
    useEffect(() => {
        if (sessionStorage.getItem('panoptly.autorestored')) return;
        sessionStorage.setItem('panoptly.autorestored', '1');
        void (async () => {
            const file = await window.panoptly.session.getLast();
            const cells = file?.cells.filter((c) => c.proxy?.raw || c.url) ?? [];
            if (!file || cells.length === 0) return;
            setGridSize(file.layout.rowWeights.length, file.layout.columnWeights.length);
            setColWeights(file.layout.columnWeights);
            setRowWeights(file.layout.rowWeights);
            void window.panoptly.grid.setWeights(
                file.layout.columnWeights,
                file.layout.rowWeights,
            );
            await window.panoptly.session.restore(file);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const launchSlot = useCallback(
        (slotIndex: number): void => {
            window.panoptly.cell.launch(slotIndex, parseLines(proxyText)[0] ?? '', launchUrl);
        },
        [proxyText, launchUrl],
    );

    // Unified launcher for the URL-first bar: pair URLs + proxies by index,
    // Launch from the Import sheet ("Launch from list"): pair each parsed line
    // (URL + optional proxy) into its own cell and fire them as a staggered batch
    // (the launch concurrency/delay from Settings). Grid mode sizes the grid —
    // Auto and Expand grow to fit; Manual+Park fixes the grid and parks (doesn't
    // launch) the cells over capacity. Resizing first is safe — main processes
    // the grid IPC before the launch batch, so the new slots exist by launch time.
    const handleImport = useCallback(
        (importRows: ImportRow[], opts: ImportOptions): void => {
            const count = importRows.length;
            if (count === 0) return;

            // Effective grid: manual = rows×cols; auto = grow-to-fit (or keep the
            // current grid). Either base then grows when over capacity + Expand.
            const current = {rows: gridState.rows, cols: gridState.cols};
            const base =
                opts.mode === 'manual'
                    ? {rows: opts.rows, cols: opts.cols}
                    : opts.growToFit
                      ? gridForCount(count)
                      : current;
            const grid =
                count > base.rows * base.cols && opts.overflow === 'expand'
                    ? gridForCount(count)
                    : base;
            const cap = grid.rows * grid.cols;

            let items = importRows;
            if (count > cap) {
                const over = count - cap;
                items = items.slice(0, cap);
                toast.warning(`${over} cell${over !== 1 ? 's' : ''} over capacity not launched`, {
                    description: `The ${grid.rows}×${grid.cols} grid holds ${cap}. Choose “Expand grid” to launch them all.`,
                });
            }

            setGridSize(grid.rows, grid.cols);
            items.forEach((r) => { if (r.url) pushRecentUrl(r.url); });

            // Each row already carries its strict url + proxy pairing (no broadcast).
            // Rows WITH a URL launch; rows with NO URL become not-yet-launched
            // placeholders ("NO URL SET" — assign a URL to launch them).
            const launchItems = items
                .map((r, i) => ({slotIndex: i, proxyLine: r.proxyLine, url: r.url}))
                .filter((it) => it.url);
            items.forEach((r, i) => {
                if (!r.url) {
                    void window.panoptly.cell.createPlaceholder({
                        slotIndex: i,
                        proxyLine: r.proxyLine || undefined,
                        label: r.label || undefined,
                    });
                }
            });
            if (launchItems.length > 0) {
                window.panoptly.launchBatch({
                    items: launchItems,
                    concurrency: appSettings.launchConcurrency,
                    delayMs: appSettings.launchDelayMs,
                });
            }

            // #19 — a no-proxy LAUNCH sends a cell out on the real IP; warn once
            // per session. Placeholders (no URL) don't launch, so a label-only or
            // proxyless-but-URL-less import never triggers this.
            const launchedNoProxy =
                launchItems.length > 0 && !hasUsableProxy(launchItems.map((it) => it.proxyLine));
            if (launchedNoProxy && !noProxyWarnedRef.current) {
                noProxyWarnedRef.current = true;
                toast.warning('Launched without a proxy', {
                    description: 'Every cell uses your real IP. Add a proxy after each URL to route them.',
                });
            }
        },
        [gridState.rows, gridState.cols, appSettings, setGridSize],
    );

    const openImport = useCallback(async () => {
        await window.panoptly.hideCells();
        setImportOpen(true);
    }, []);

    const closeImport = useCallback(() => {
        setImportOpen(false);
        void window.panoptly.showCells();
    }, []);

    // ── Grid select mode (bulk actions) ─────────────────────────────────────
    const exitSelectMode = useCallback((): void => {
        setSelectMode(false);
        setSelectedSlots(new Set());
        setSelectPick(null);
    }, []);

    const toggleSelectMode = useCallback((): void => {
        setSelectMode((on) => {
            if (on) {
                setSelectedSlots(new Set());
                setSelectPick(null);
            }
            return !on;
        });
    }, []);

    const toggleSelectSlot = useCallback((i: number): void => {
        setSelectPick(null);
        setSelectedSlots((prev) => {
            const next = new Set(prev);
            if (next.has(i)) next.delete(i);
            else next.add(i);
            return next;
        });
    }, []);

    const applySelectPick = useCallback(
        (key: SelectPick): void => {
            const sel = new Set<number>();
            for (const c of gridState.cells) {
                const ok =
                    key === 'all'
                        ? c.state !== 'empty'
                        : key === 'live'
                          ? c.status === 'live'
                          : key === 'dead'
                            ? c.status === 'dead' || c.status === 'error'
                            : key === 'crashed'
                              ? c.status === 'crashed'
                              : !!c.muted;
                if (ok) sel.add(c.slotIndex);
            }
            setSelectedSlots(sel);
            setSelectPick(key);
        },
        [gridState.cells],
    );

    const bulkSelected = useCallback((fn: (i: number) => void): void => selectedSlots.forEach(fn), [selectedSlots]);
    const bulkReload = useCallback(() => bulkSelected((i) => void window.panoptly.cell.reload(i, 'normal')), [bulkSelected]);
    const bulkMute = useCallback(() => bulkSelected((i) => void window.panoptly.cell.setMuted(i, true)), [bulkSelected]);
    const bulkVerify = useCallback(() => bulkSelected((i) => void window.panoptly.cell.verify(i)), [bulkSelected]);
    const bulkPark = useCallback(() => {
        bulkSelected((i) => void window.panoptly.cell.park(i));
        exitSelectMode();
    }, [bulkSelected, exitSelectMode]);
    const bulkClose = useCallback(() => {
        bulkSelected((i) => void window.panoptly.cell.close(i));
        exitSelectMode();
    }, [bulkSelected, exitSelectMode]);

    // Select mode acts on grid tiles (Grid + Split); entering Table exits it
    // (the table has its own row-checkbox selection).
    useEffect(() => {
        if (viewMode === 'table') exitSelectMode();
    }, [viewMode, exitSelectMode]);

    // ── First-run starter ───────────────────────────────────────────────────

    const markOnboardingSeen = useCallback((): void => {
        setAppSettings((s) => ({...s, onboardingSeen: true}));
        void window.panoptly.settings.set({onboardingSeen: true});
    }, []);

    const openStarter = useCallback(async () => {
        await window.panoptly.hideCells();
        setStarterOpen(true);
    }, []);

    const dismissStarter = useCallback((): void => {
        markOnboardingSeen();
        setStarterOpen(false);
        void window.panoptly.showCells();
    }, [markOnboardingSeen]);

    const starterSameUrl = useCallback((): void => {
        // Design cards 1 + 2 both open the Import sheet (handoff §7.1). A dedicated
        // "same URL across all cells" broadcast has no home post-restructure — TODO.
        markOnboardingSeen();
        setStarterOpen(false);
        setImportOpen(true); // cells already hidden by the starter
    }, [markOnboardingSeen]);

    const starterUrlList = useCallback((): void => {
        markOnboardingSeen();
        setStarterOpen(false);
        setImportOpen(true); // cells already hidden by the starter
    }, [markOnboardingSeen]);

    const starterSetupProxies = useCallback((): void => {
        // Design card 3 (openSettingsFromOnboarding): close, open the rail, and
        // guide the user to create a proxy pool there.
        dismissStarter();
        setRailCollapsed(false);
        toast.info('Create a proxy pool in the left sidebar: Proxy Pools, then New pool');
    }, [dismissStarter]);

    // Apply to Grid — same stagger strategy; navigate-only rows still fire instantly
    const handleApply = useCallback(
        (rows: RowEntry[]): void => {
            const toLaunch: {
                slotIndex: number;
                proxyLine: string;
                url: string;
            }[] = [];

            for (const row of rows) {
                if (row.proxy?.valid) {
                    toLaunch.push({
                        slotIndex: row.slotIndex,
                        proxyLine: row.proxy.raw,
                        url: row.url || 'about:blank',
                    });
                } else if (row.url) {
                    const state = cellMap.get(row.slotIndex)?.state;
                    if (!state || state === 'empty')
                        toLaunch.push({
                            slotIndex: row.slotIndex,
                            proxyLine: '',
                            url: row.url,
                        });
                    else window.panoptly.cell.loadUrl(row.slotIndex, row.url);
                }
            }

            if (toLaunch.length > 0) {
                window.panoptly.launchBatch({
                    items: toLaunch,
                    concurrency: appSettings.launchConcurrency,
                    delayMs: appSettings.launchDelayMs,
                });
            }
        },
        [cellMap, appSettings],
    );

    // ── Export (wired from File menu → ConfigPanel) ─────────────────────────

    // The Export Results write is owned by ConfigPanel (it holds the row data);
    // it registers a spec-based handler here, which the Export Results modal and
    // the legacy `export:trigger` IPC both drive.
    const exportHandlerRef = useRef<((spec: ResultsExportSpec) => void) | null>(
        null,
    );

    const registerExport = useCallback(
        (fn: ((spec: ResultsExportSpec) => void) | null): void => {
            exportHandlerRef.current = fn;
        },
        [],
    );

    const handleExportResults = useCallback((spec: ResultsExportSpec): void => {
        if (!exportHandlerRef.current) {
            toast.error('Open the Config panel (Advanced) to export results');
            return;
        }
        exportHandlerRef.current(spec);
    }, []);

    // "Copy exit IPs" quick action — small (IPs only), so clipboard is fine even
    // though the full results table is save-to-file only. Read through a ref so the
    // handler is stable (the native-menu IPC listener subscribes once). App owns the
    // verification data, so this works whether or not the Advanced panel is open.
    const copyIpsRef = useRef<{ slots: number[]; verified: Map<number, CellProxyVerifiedPayload> }>({
        slots: [],
        verified: new Map(),
    });
    copyIpsRef.current = { slots: liveCells.map((c) => c.slotIndex), verified: proxyVerified };

    const handleCopyIps = useCallback((): void => {
        const { slots, verified } = copyIpsRef.current;
        const lines: string[] = [];
        for (const slot of slots) {
            const v = verified.get(slot);
            if (v && !v.dead && v.ip) lines.push(`${v.ip}\t${v.geo}`);
        }
        if (lines.length === 0) {
            toast.error('No verified IPs to copy');
            return;
        }
        void navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
        toast.success(`Copied ${lines.length} IP${lines.length !== 1 ? 's' : ''} to clipboard`);
    }, []);

    // Legacy `export:trigger` tokens (native/test) → a full-column spec, plus the
    // native "Copy exit IPs" item (copy-ips token).
    useEffect(
        () =>
            window.panoptly.on.triggerExport((f) => {
                if (f === COPY_IPS_TOKEN) {
                    handleCopyIps();
                    return;
                }
                const fmt: ExportFormat = f as ExportFormat;
                const format = fmt.startsWith('json') ? 'json' : fmt.startsWith('tsv') ? 'tsv' : 'csv';
                handleExportResults({ columns: ALL_RESULT_COLUMNS, format, liveOnly: fmt === 'csv-live' });
            }),
        [handleExportResults, handleCopyIps],
    );

    // Native File menu → open the export modals (mirrors the renderer File menu).
    useEffect(() => window.panoptly.on.openExportWorkspace(() => setExportWsOpen(true)), []);
    useEffect(() => window.panoptly.on.openExportResults(() => setExportResultsOpen(true)), []);

    const saveSettings = useCallback((next: AppSettings): void => {
        setAppSettings(next);
        void window.panoptly.settings.set(next);
        closeSettings();
    }, [closeSettings]);

    const changeViewMode = useCallback((next: ViewMode): void => {
        setViewMode(next);
        persistViewMode(next);
        // Design §6.5b: picking Grid re-opens the inspector.
        if (next === 'grid') setInspectorCollapsed(false);
        // Cell inset is synced by the panel-height effect above.
    }, []);

    // Split divider: drag to set splitRatio (the table pane's share of the
    // content area). Resends panel.setHeight live so the native grid tracks the
    // cursor; the panel-height effect reconciles after commit. Persist on release.
    const splitDragRef = useRef<{startY: number; startRatio: number} | null>(null);
    const startSplitDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            const avail = Math.max(1, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT);
            splitDragRef.current = {startY: e.clientY, startRatio: splitRatio};
            let last = splitRatio;
            const onMove = (ev: MouseEvent): void => {
                if (!splitDragRef.current) return;
                const dy = ev.clientY - splitDragRef.current.startY;
                const r = clampSplitRatio(splitDragRef.current.startRatio + dy / avail);
                last = r;
                setSplitRatio(r);
                window.panoptly.panel.setHeight(Math.round(avail * r));
            };
            const onUp = (): void => {
                splitDragRef.current = null;
                persistSplitRatio(last);
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [height, splitRatio],
    );
    // #40-style keyboard resize for the split divider (role="separator").
    const nudgeSplit = useCallback(
        (e: React.KeyboardEvent): void => {
            const STEP = 0.02;
            const PAGE = 0.08;
            let next: number | null = null;
            if (e.key === 'ArrowUp') next = splitRatio - STEP;
            else if (e.key === 'ArrowDown') next = splitRatio + STEP;
            else if (e.key === 'PageUp') next = splitRatio - PAGE;
            else if (e.key === 'PageDown') next = splitRatio + PAGE;
            else if (e.key === 'Home') next = SPLIT_RATIO_MIN;
            else if (e.key === 'End') next = SPLIT_RATIO_MAX;
            if (next === null) return;
            e.preventDefault();
            const clamped = clampSplitRatio(next);
            setSplitRatio(clamped);
            persistSplitRatio(clamped);
        },
        [splitRatio],
    );

    // ── Rail / inspector horizontal resize (drag the inner edge) ────────────
    const railDragRef = useRef<{startX: number; startW: number} | null>(null);
    const startRailDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            railDragRef.current = {startX: e.clientX, startW: railSize};
            let last = railSize;
            const onMove = (ev: MouseEvent): void => {
                if (!railDragRef.current) return;
                last = clampRailWidth(railDragRef.current.startW + (ev.clientX - railDragRef.current.startX));
                setRailSize(last);
            };
            const onUp = (): void => {
                railDragRef.current = null;
                persistRailWidth(last);
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [railSize],
    );
    const inspectorDragRef = useRef<{startX: number; startW: number} | null>(null);
    const startInspectorDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            inspectorDragRef.current = {startX: e.clientX, startW: inspectorSize};
            let last = inspectorSize;
            const onMove = (ev: MouseEvent): void => {
                if (!inspectorDragRef.current) return;
                // Inspector hugs the right edge: dragging its handle left grows it.
                last = clampInspectorWidth(inspectorDragRef.current.startW - (ev.clientX - inspectorDragRef.current.startX));
                setInspectorSize(last);
            };
            const onUp = (): void => {
                inspectorDragRef.current = null;
                persistInspectorWidth(last);
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [inspectorSize],
    );
    const nudgeRail = useCallback(
        (e: React.KeyboardEvent): void => {
            const STEP = 8;
            let next: number | null = null;
            if (e.key === 'ArrowLeft') next = railSize - STEP;
            else if (e.key === 'ArrowRight') next = railSize + STEP;
            else if (e.key === 'Home') next = RAIL_WIDTH_MIN;
            else if (e.key === 'End') next = RAIL_WIDTH_MAX;
            if (next === null) return;
            e.preventDefault();
            const w = clampRailWidth(next);
            setRailSize(w);
            persistRailWidth(w);
        },
        [railSize],
    );
    const nudgeInspector = useCallback(
        (e: React.KeyboardEvent): void => {
            const STEP = 8;
            let next: number | null = null;
            // Left grows the right-hugging inspector; right shrinks it.
            if (e.key === 'ArrowLeft') next = inspectorSize + STEP;
            else if (e.key === 'ArrowRight') next = inspectorSize - STEP;
            else if (e.key === 'Home') next = INSPECTOR_WIDTH_MIN;
            else if (e.key === 'End') next = INSPECTOR_WIDTH_MAX;
            if (next === null) return;
            e.preventDefault();
            const w = clampInspectorWidth(next);
            setInspectorSize(w);
            persistInspectorWidth(w);
        },
        [inspectorSize],
    );

    const startDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            const currentH = panelHeightOverride ?? CONFIG_PANEL_HEIGHT;
            dragRef.current = {startY: e.clientY, startH: currentH};
            let lastH = currentH;
            const onMove = (ev: MouseEvent): void => {
                if (!dragRef.current) return;
                const newH = Math.max(
                    80,
                    Math.min(
                        dragRef.current.startH +
                            (ev.clientY - dragRef.current.startY),
                        height - CHROME_HEIGHT - 100,
                    ),
                );
                lastH = newH;
                setPanelHeightOverride(newH);
                window.panoptly.panel.setHeight(newH);
            };
            const onUp = (): void => {
                dragRef.current = null;
                persistPanelHeight(lastH); // persist once at drag end
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [panelHeightOverride, height],
    );

    // #40 — keyboard resize for the panel separator. Mirrors the drag clamp;
    // Arrow = fine step, PageUp/Down = coarse, Home/End = min/max.
    const clampPanelHeight = useCallback(
        (h: number): number => Math.max(80, Math.min(h, height - CHROME_HEIGHT - 100)),
        [height],
    );
    const nudgePanel = useCallback(
        (e: React.KeyboardEvent): void => {
            const FINE = 24;
            const COARSE = 96;
            const cur = panelHeightOverride ?? CONFIG_PANEL_HEIGHT;
            let next: number | null = null;
            if (e.key === 'ArrowUp') next = cur - FINE;
            else if (e.key === 'ArrowDown') next = cur + FINE;
            else if (e.key === 'PageUp') next = cur - COARSE;
            else if (e.key === 'PageDown') next = cur + COARSE;
            else if (e.key === 'Home') next = 80;
            else if (e.key === 'End') next = height - CHROME_HEIGHT - 100;
            if (next === null) return;
            e.preventDefault();
            const clamped = clampPanelHeight(next);
            setPanelHeightOverride(clamped);
            window.panoptly.panel.setHeight(clamped);
            persistPanelHeight(clamped);
        },
        [panelHeightOverride, height, clampPanelHeight],
    );

    // ── Layout ─────────────────────────────────────────────────────────────

    // Table view is a full-area swap: the panel fills the whole content area
    // (pushing the DOM grid off-screen), and the native cell views are detached
    // via hideCells while it's shown (see the tableOpen effect above) so they
    // can't composite over the table. Split view sizes the panel to the table
    // pane (splitTablePaneHeight) and keeps the cells live below the divider.
    // panelHeightOverride / CONFIG_PANEL_HEIGHT are now vestigial.
    const currentPanelHeight = tableOpen
        ? Math.max(0, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT)
        : splitTablePaneHeight;
    // Select mode reserves a bottom inset for the bulk-action bar (grid view only).
    const bottomInset = STATUS_BAR_HEIGHT + (selectMode ? BULK_BAR_HEIGHT : 0) + (govExpanded ? GOV_PANEL_HEIGHT : 0);
    const cellAreaHeight = height - CHROME_HEIGHT - currentPanelHeight - bottomInset;
    // The grid-top band (matching main's getSlotRects) reserves room for the split
    // divider whenever a panel is visible, so the divider never overlaps a cell.
    const gridTopOffset =
        (panelVisible ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;

    // Guard against a one-frame array-length mismatch right after a resize.
    const colW = colWeights.length === gridState.cols ? colWeights : Array(gridState.cols).fill(1);
    const rowW = rowWeights.length === gridState.rows ? rowWeights : Array(gridState.rows).fill(1);
    const railWidth = railCollapsed ? SIDEBAR_COLLAPSED_WIDTH : railSize;
    const inspectorWidth = inspectorCollapsed ? SIDEBAR_COLLAPSED_WIDTH : inspectorSize;
    const gridAreaW = width - GRID_OUTER_PAD * 2 - railWidth - inspectorWidth;
    const gridAreaH = cellAreaHeight - gridTopOffset - GRID_OUTER_PAD;

    // Single source of truth shared with main (computeGridLayout). 'fit' is the
    // legacy weight-distributed layout; the fixed modes lock a cell dimension and
    // scroll, hiding cells that fall partly off-screen (no native clip rect).
    const gridLayoutResult = computeGridLayout({
        mode: gridSizing.mode,
        cols: gridState.cols,
        rows: gridState.rows,
        columnWeights: colW,
        rowWeights: rowW,
        cellW: gridSizing.cellW,
        cellH: gridSizing.cellH,
        gap: gridState.gap,
        areaW: gridAreaW,
        areaH: gridAreaH,
        scrollLeft: gridScroll.left,
        scrollTop: gridScroll.top,
    });
    const slotRects = gridLayoutResult.rects;
    const slotVisible = gridLayoutResult.visible;
    const overflowX = Math.max(0, gridLayoutResult.contentW - gridAreaW);
    const overflowY = Math.max(0, gridLayoutResult.contentH - gridAreaH);
    const gridScrollable = gridSizing.mode !== 'fit' && (overflowX > 0.5 || overflowY > 0.5);

    // Wheel-scroll the fixed sizing modes (no native scrollbar, so the OS
    // scrollbar can't be covered by the native cell views). Vertical wheel
    // scrolls the locked-vertical axis; Shift (or a horizontal-only mode) scrolls
    // sideways. Reports the clamped offset to main so the native views follow.
    const onGridWheel = (e: React.WheelEvent): void => {
        if (!gridScrollable) return;
        const lockW = gridSizing.mode === 'horizontal' || gridSizing.mode === 'free';
        const lockH = gridSizing.mode === 'vertical' || gridSizing.mode === 'free';
        let dl = 0;
        let dt = 0;
        if (lockH && !(lockW && e.shiftKey)) dt = e.deltaY;
        if (lockW && (e.shiftKey || !lockH)) dl = e.deltaY || e.deltaX;
        else if (lockW && e.deltaX) dl = e.deltaX;
        const left = Math.min(overflowX, Math.max(0, gridScroll.left + dl));
        const top = Math.min(overflowY, Math.max(0, gridScroll.top + dt));
        if (left === gridScroll.left && top === gridScroll.top) return;
        e.preventDefault();
        setGridScroll({left, top});
        void window.panoptly.grid.setScroll(left, top);
    };

    // Bottom status bar data (governor awake/total + failed cells).
    const liveCount = gridState.cells.filter((c) => c.state === 'live').length;
    const failedSlots = gridState.cells
        .filter((c) => c.status === 'dead' || c.status === 'error' || c.status === 'crashed')
        .map((c) => c.slotIndex);

    // The right inspector reflects the focused (last-clicked) cell.
    const fInfo = cellMap.get(focusedSlot);
    const inspectorCell =
        fInfo && fInfo.state === 'live'
            ? {
                  slotIndex: focusedSlot,
                  isLive: true,
                  status: fInfo.status,
                  url: navStates.get(focusedSlot)?.url,
                  navState: navStates.get(focusedSlot),
                  proxyVerified: proxyVerified.get(focusedSlot),
                  proxy: fInfo.proxy,
                  hasProxy: !!fInfo.proxy?.raw,
                  muted: fInfo.muted ?? false,
                  soloed: soloedSlot === focusedSlot,
                  isLeader: mirror.leaderSlot === focusedSlot,
                  persistent: fInfo.persistent ?? false,
                  override: fInfo.override,
              }
            : fInfo && fInfo.state === 'placeholder'
            ? {
                  slotIndex: focusedSlot,
                  isLive: false,
                  isPlaceholder: true,
                  status: 'idle' as const,
                  url: fInfo.url,
                  proxy: fInfo.proxy,
                  hasProxy: !!fInfo.proxy?.raw,
                  muted: false,
                  soloed: false,
                  isLeader: false,
                  label: fInfo.label,
              }
            : null;
    const inspectorLocationLabel = locationId ? findLocation(locationId)?.label : undefined;

    const sendWeights = (c: number[], r: number[]): void => {
        void window.panoptly.grid.setWeights(c, r);
    };
    const applyColWeights = (c: number[]): void => { setColWeights(c); sendWeights(c, rowW); };
    const applyRowWeights = (r: number[]): void => { setRowWeights(r); sendWeights(colW, r); };
    const resetGridLayout = (): void => {
        const c = Array(gridState.cols).fill(1);
        const r = Array(gridState.rows).fill(1);
        setColWeights(c); setRowWeights(r); sendWeights(c, r);
    };

    return (
        <div className={styles.root} style={densityVars(appSettings.cellDensity)}>
                {/* ── App shell — Fluent title bar + command bar ──────────── */}
                <AppShell
                    rows={gridState.rows}
                    cols={gridState.cols}
                    setGridSize={setGridSize}
                    onResetGridLayout={resetGridLayout}
                    gridSizing={gridSizing}
                    onSetGridSizing={applyGridSizing}
                    workspaceName={workspaceName}
                    filterText={filterText}
                    onFilterText={onFilterText}
                    searchCells={searchCells}
                    onSearchSelect={onSearchSelect}
                    searchCommitted={searchCommitted}
                    onCommitSearch={() => setSearchCommitted(true)}
                    onClearSearch={clearSearch}
                    tableFilter={tableFilter}
                    onTableFilterChange={setTableFilter}
                    onOpenImport={() => void openImport()}
                    selectMode={selectMode}
                    onToggleSelectMode={toggleSelectMode}
                    viewMode={viewMode}
                    onViewModeChange={changeViewMode}
                    showProxyLabels={showProxyLabels}
                    onToggleProxyLabels={() => setShowProxyLabels((s) => !s)}
                    cellLabel={cellLabel}
                    onSetCellLabel={setCellLabel}
                    chromeVisible={chromeVisible}
                    onToggleChrome={() => {
                        const next = !chromeVisible;
                        setChromeVisible(next);
                        void window.panoptly.setCellChromeVisible(next);
                    }}
                    columnToggles={columnToggles}
                    onToggleColumn={toggleTableColumn}
                    onResetTableColumns={resetTableColumns}
                    anyMuted={anyMuted}
                    onToggleMuteAll={() => {
                        if (anyMuted) {
                            void window.panoptly.unmuteAll();
                            toast('All live cells unmuted');
                        } else {
                            void window.panoptly.muteAll();
                            toast('All live cells muted', {
                                action: {
                                    label: 'Undo',
                                    onClick: () => void window.panoptly.unmuteAll(),
                                },
                            });
                        }
                    }}
                    mirrorEnabled={mirror.enabled}
                    mirrorLeaderSlot={mirror.leaderSlot}
                    liveCount={liveCells.length}
                    onToggleMirror={onToggleMirror}
                    onMirrorNav={(action) => void window.panoptly.mirror.nav({action})}
                    isMaximized={isMaximized}
                    statusCounts={statusCounts}
                    openMenu={openMenu}
                    onMenuOpenChange={onMenuOpenChange}
                    switchMenu={switchMenu}
                    onOverlayOpenChange={overlayPresets}
                    onExportWorkspace={() => setExportWsOpen(true)}
                    onExportResults={() => setExportResultsOpen(true)}
                    onCopyIps={handleCopyIps}
                    openSettings={() => {
                        void openSettings();
                    }}
                    onNewSession={() => {
                        void window.panoptly.session.newSession();
                        setWorkspaceName('Untitled');
                        void openStarter();
                    }}
                    emulationMode={emulationMode}
                    onSetEmulationMode={(m) =>
                        void window.panoptly.settings.setEmulationMode(m)
                    }
                    viewportWidth={viewportWidth}
                    onSetViewportWidth={onSetViewportWidth}
                    locationId={locationId}
                    onSetLocation={onSetLocation}
                    themeMode={themeMode}
                    onToggleTheme={onToggleTheme}
                />

                {/* ── Left workspace rail (new IA) ─────────────────────────── */}
                {railCollapsed ? (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            left: 0,
                            bottom: bottomInset,
                            width: SIDEBAR_COLLAPSED_WIDTH,
                            zIndex: 9,
                        }}
                    >
                        <RailReopenButton onClick={() => setRailCollapsed(false)} />
                    </div>
                ) : (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            left: 0,
                            bottom: bottomInset,
                            width: railSize,
                            zIndex: 9,
                        }}
                    >
                        <WorkspaceRail
                            parkedCells={parkedCells}
                            totalSlots={gridState.rows * gridState.cols}
                            occupiedSlots={occupiedSlots}
                            proxyText={proxyText}
                            onProxyText={setProxyText}
                            credStoreUnavailable={credStoreUnavailable}
                            onWorkspaceName={setWorkspaceName}
                            onCollapse={() => setRailCollapsed(true)}
                            onNewSession={() => {
                                void window.panoptly.session.newSession();
                                setWorkspaceName('Untitled');
                                void openStarter();
                            }}
                        />
                    </div>
                )}

                {/* ── Right inspector (new IA) ─────────────────────────────── */}
                {inspectorCollapsed ? (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            right: 0,
                            bottom: bottomInset,
                            width: SIDEBAR_COLLAPSED_WIDTH,
                            zIndex: 9,
                        }}
                    >
                        <InspectorReopenButton onClick={() => setInspectorCollapsed(false)} />
                    </div>
                ) : (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            right: 0,
                            bottom: bottomInset,
                            width: inspectorSize,
                            zIndex: 9,
                        }}
                    >
                        <Inspector
                            cell={inspectorCell}
                            mirroring={mirror.enabled}
                            disableWebRtc={appSettings.disableWebRtc}
                            emulationMode={emulationMode}
                            viewportWidth={viewportWidth}
                            locationLabel={inspectorLocationLabel}
                            stats={cellStats.get(focusedSlot)}
                            onCollapse={() => setInspectorCollapsed(true)}
                        />
                    </div>
                )}

                {/* ── Side-panel resize handles (drag the inner edge) ───────── */}
                {!railCollapsed && (
                    <div
                        className={styles.sideResizer}
                        style={{top: CHROME_HEIGHT, left: railSize - 7, bottom: bottomInset}}
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Resize the workspace rail"
                        aria-valuemin={RAIL_WIDTH_MIN}
                        aria-valuemax={RAIL_WIDTH_MAX}
                        aria-valuenow={railSize}
                        tabIndex={0}
                        title="Drag to resize the workspace rail"
                        onMouseDown={startRailDrag}
                        onKeyDown={nudgeRail}
                    >
                        <span className={styles.sideResizerGrip} />
                    </div>
                )}
                {!inspectorCollapsed && (
                    <div
                        className={styles.sideResizer}
                        style={{top: CHROME_HEIGHT, right: inspectorSize - 7, bottom: bottomInset}}
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Resize the inspector"
                        aria-valuemin={INSPECTOR_WIDTH_MIN}
                        aria-valuemax={INSPECTOR_WIDTH_MAX}
                        aria-valuenow={inspectorSize}
                        tabIndex={0}
                        title="Drag to resize the inspector"
                        onMouseDown={startInspectorDrag}
                        onKeyDown={nudgeInspector}
                    >
                        <span className={styles.sideResizerGrip} />
                    </div>
                )}

                {/* ── Table pane (Table + Split views) ────────────────────── */}
                {panelVisible && (
                    <div
                        className={styles.panelWrap}
                        style={{
                            top: CHROME_HEIGHT,
                            left: railWidth,
                            right: inspectorWidth,
                            height: currentPanelHeight,
                            display: 'flex',
                            flexDirection: 'column',
                        }}
                    >
                        <TableView
                            totalSlots={gridState.rows * gridState.cols}
                            cells={gridState.cells}
                            navStates={navStates}
                            proxyVerified={proxyVerified}
                            cellStats={cellStats}
                            stats={stats}
                            filterText={filterText}
                            filter={tableFilter}
                            onClearFilter={() => setFilterText('')}
                            hoveredSlot={hoveredSlot}
                            onHoverSlot={setHoveredSlot}
                            soloedSlot={soloedSlot}
                            onSelectCell={setFocusedSlot}
                            inSplit={splitOpen}
                            columnWidths={tableColumns.widths}
                            onColumnWidth={(id, w) =>
                                setTableColumns((p) => ({...p, widths: {...p.widths, [id]: w}}))
                            }
                        />
                        {/* ConfigPanel kept mounted but hidden purely for its side
                            effects (Export registration + the periodic re-verify
                            loop) until Stage 8 extracts that logic and deletes it. */}
                        <div style={{display: 'none'}} aria-hidden>
                            <ConfigPanel
                                totalSlots={gridState.rows * gridState.cols}
                                cells={gridState.cells}
                                navStates={navStates}
                                proxyVerified={proxyVerified}
                                hoveredSlot={hoveredSlot}
                                onHoverSlot={setHoveredSlot}
                                onApply={handleApply}
                                onCloseCell={(slotIndex) =>
                                    window.panoptly.cell.close(slotIndex)
                                }
                                showProxyLabels={showProxyLabels}
                                soloedSlot={soloedSlot}
                                cellStats={cellStats}
                                tableColumns={tableColumns}
                                onTableColumnsChange={setTableColumns}
                                launchConcurrency={appSettings.launchConcurrency}
                                launchDelayMs={appSettings.launchDelayMs}
                                onRegisterExport={registerExport}
                            />
                        </div>
                    </div>
                )}

                {/* ── Split divider — drag (or arrow keys) to resize the panes ─ */}
                {splitOpen && (
                    <div
                        className={styles.splitDivider}
                        style={{
                            top: CHROME_HEIGHT + currentPanelHeight,
                            left: railWidth,
                            right: inspectorWidth,
                            height: GRID_DRAG_HANDLE_HEIGHT,
                        }}
                        role="separator"
                        aria-orientation="horizontal"
                        aria-label="Resize the table and grid panes"
                        aria-valuemin={Math.round(SPLIT_RATIO_MIN * 100)}
                        aria-valuemax={Math.round(SPLIT_RATIO_MAX * 100)}
                        aria-valuenow={Math.round(splitRatio * 100)}
                        tabIndex={0}
                        title="Drag to resize the table / grid split"
                        onMouseDown={startSplitDrag}
                        onKeyDown={nudgeSplit}
                    >
                        <span className={styles.splitGrip} />
                    </div>
                )}

                {/* ── Grid overlay ─────────────────────────────────────────── */}
                {/* C12 / N25 — a labelled landmark for the cell grid; tiles use a
                    roving tabindex so Tab enters once and arrow keys move between
                    cells (handled per-tile via onKeyDown). */}
                <BottomStatusBar
                    stats={stats}
                    live={liveCount}
                    total={liveCount + parkedCells.length}
                    failed={failedSlots.length}
                    governorEnabled={appSettings.memGovernorEnabled}
                    maxAwakeCells={appSettings.memMaxAwakeCells}
                    failClosed={!appSettings.proxyFallbackDirect}
                    webrtcGuard={appSettings.disableWebRtc}
                    ramBudgetMb={appSettings.memRamWarnMb}
                    onRelaunchFailed={() => failedSlots.forEach((sl) => void window.panoptly.cell.reload(sl, 'normal'))}
                    expanded={govExpanded}
                    onToggle={() => setGovExpanded((v) => !v)}
                />

                {/* Grid select mode: bulk-action bar docked above the status bar. */}
                {selectMode && (
                    <div
                        style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: STATUS_BAR_HEIGHT,
                            height: BULK_BAR_HEIGHT,
                            zIndex: 12,
                        }}
                    >
                        <BulkActionBar
                            count={selectedSlots.size}
                            activePick={selectPick}
                            onPick={applySelectPick}
                            onReload={bulkReload}
                            onMute={bulkMute}
                            onVerify={bulkVerify}
                            onPark={bulkPark}
                            onClose={bulkClose}
                            onDone={exitSelectMode}
                        />
                    </div>
                )}

                <div
                    className={styles.gridOverlay}
                    style={{top: CHROME_HEIGHT + currentPanelHeight, left: railWidth, right: inspectorWidth, bottom: bottomInset}}
                    role="group"
                    aria-label="Cell grid, use arrow keys to move between cells"
                    onWheel={onGridWheel}
                >
                    {(soloedSlot !== null &&
                    cellMap.get(soloedSlot)?.state === 'live'
                        ? [
                              {
                                  i: soloedSlot,
                                  style: {
                                      position: 'absolute',
                                      left: GRID_OUTER_PAD,
                                      top: gridTopOffset,
                                      right: GRID_OUTER_PAD,
                                      bottom: GRID_OUTER_PAD,
                                  } as React.CSSProperties,
                              },
                          ]
                        : slotRects.map((rect, i) => ({
                              i,
                              style: {
                                  position: 'absolute',
                                  left: rect.x + GRID_OUTER_PAD,
                                  top: rect.y + gridTopOffset,
                                  width: rect.width,
                                  height: rect.height,
                              } as React.CSSProperties,
                          }))
                    ).map(({i, style}) => {
                        // A fixed sizing mode hides cells scrolled partly off-screen
                        // (kept in lock-step with main's native-view visibility).
                        if (soloedSlot === null && slotVisible[i] === false) return null;
                        const info = cellMap.get(i);
                        const isLive = info?.state === 'live';
                        const isPlaceholder = info?.state === 'placeholder';
                        const isHovered = hoveredSlot === i;
                        return (
                            <CellTile
                                key={i}
                                index={i}
                                style={style}
                                isLive={isLive}
                                isPlaceholder={isPlaceholder}
                                placeholderUrl={info?.url}
                                isHovered={isHovered}
                                soloed={soloedSlot === i}
                                chromeVisible={chromeVisible}
                                muted={info?.muted ?? false}
                                label={info?.label}
                                hasProxy={!!info?.proxy?.raw}
                                proxyRaw={info?.proxy?.raw}
                                navState={navStates.get(i)}
                                proxyVerified={proxyVerified.get(i)}
                                showHint={i === 0 && occupiedSlots.size === 0}
                                browserStatus={info?.status}
                                loadError={info?.loadError}
                                crashAttempt={info?.crashAttempt}
                                crashMaxRetries={appSettings.crashMaxRetries}
                                mirrorEnabled={mirror.enabled}
                                isLeader={mirror.leaderSlot === i}
                                onMakeLeader={() => onMakeLeader(i)}
                                onHoverEnter={() => setHoveredSlot(i)}
                                onHoverLeave={() => setHoveredSlot(null)}
                                onLaunch={() => launchSlot(i)}
                                isFocused={focusedSlot === i}
                                onFocus={() => setFocusedSlot(i)}
                                onSelect={() => setFocusedSlot(i)}
                                selecting={selectMode}
                                isBulkSelected={selectedSlots.has(i)}
                                onToggleSelect={() => toggleSelectSlot(i)}
                                onKeyDown={handleCellKeyDown}
                                cellLabel={cellLabel}
                                mobile={(info?.override?.device ?? emulationMode) === 'mobile'}
                                persistent={info?.persistent}
                                density={appSettings.cellDensity}
                                proxyEnforce={appSettings.proxyEnforcementWarn}
                            />
                        );
                    })}
                    {/* Per-gutter cell resizing only applies to the fit layout;
                        the fixed modes use a single locked cell size. */}
                    {soloedSlot === null && gridSizing.mode === 'fit' && (
                        <GridResizers
                            slotRects={slotRects}
                            cols={gridState.cols}
                            rows={gridState.rows}
                            gap={gridState.gap}
                            outerPad={GRID_OUTER_PAD}
                            topOffset={gridTopOffset}
                            totalWidth={gridAreaW}
                            totalHeight={gridAreaH}
                            colWeights={colW}
                            rowWeights={rowW}
                            onColWeights={applyColWeights}
                            onRowWeights={applyRowWeights}
                        />
                    )}

                    {/* Scroll-position indicators (fixed modes) — live in the outer
                        padding so the native cell views never paint over them. */}
                    {soloedSlot === null && overflowY > 0.5 && (
                        <div
                            className={styles.gridScrollV}
                            style={{top: gridTopOffset, height: gridAreaH}}
                            aria-hidden
                        >
                            <span
                                className={styles.gridScrollThumb}
                                style={{
                                    top: `${(gridScroll.top / gridLayoutResult.contentH) * 100}%`,
                                    height: `${(gridAreaH / gridLayoutResult.contentH) * 100}%`,
                                }}
                            />
                        </div>
                    )}
                    {soloedSlot === null && overflowX > 0.5 && (
                        <div
                            className={styles.gridScrollH}
                            style={{left: GRID_OUTER_PAD, width: gridAreaW}}
                            aria-hidden
                        >
                            <span
                                className={styles.gridScrollThumb}
                                style={{
                                    left: `${(gridScroll.left / gridLayoutResult.contentW) * 100}%`,
                                    width: `${(gridAreaW / gridLayoutResult.contentW) * 100}%`,
                                }}
                            />
                        </div>
                    )}
                </div>

                {/* Parked cells now live in the left workspace rail (Stage 3). */}

                {/* ── Settings ─────────────────────────────────────────────── */}
                <SettingsDialog
                    open={settingsOpen}
                    initial={appSettings}
                    defaultIpEchoUrl={DEFAULT_IP_ECHO_URL}
                    onSave={saveSettings}
                    onClose={closeSettings}
                    initialTab={settingsTab}
                />

                {/* ── Export Workspace / Export Results modals (C4) ────────── */}
                <ExportWorkspaceDialog open={exportWsOpen} onClose={() => setExportWsOpen(false)} />
                <ExportResultsDialog
                    open={exportResultsOpen}
                    onClose={() => setExportResultsOpen(false)}
                    onExport={handleExportResults}
                />

                {/* ── User guide ───────────────────────────────────────────── */}
                <HelpDialog open={helpOpen} onClose={closeHelp} />

                {/* ── Re-enter proxy passwords after a shared-workspace open (A) ── */}
                <MissingCredsDialog needs={credNeeds} credStoreUnavailable={credStoreUnavailable} onClose={() => setCredNeeds([])} />

                {/* ── Open a list of URLs ──────────────────────────────────── */}
                <ImportSheet
                    open={importOpen}
                    onClose={closeImport}
                    gridRows={gridState.rows}
                    gridCols={gridState.cols}
                    onImport={handleImport}
                />

                {/* ── First-run starter ────────────────────────────────────── */}
                <StarterDialog
                    open={starterOpen}
                    onDismiss={dismissStarter}
                    onSameUrl={starterSameUrl}
                    onImportList={starterUrlList}
                    onSetupProxies={starterSetupProxies}
                />

                {/* ── Toasts — bottom-right, themed by FluentProvider ──────── */}
                <PanoptlyToaster />
        </div>
    );
}

