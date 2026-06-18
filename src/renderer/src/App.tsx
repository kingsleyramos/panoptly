import React, {useEffect, useState, useCallback, useRef, useMemo} from 'react';
import {Toaster, toast} from 'sonner';
import {
    Zap,
    LayoutGrid,
    Grid2x2,
    ChevronDown,
    VolumeX,
    Grip,
    Minus,
    Square,
    Copy,
    Fullscreen,
    X as WindowClose,
    Plus,
} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Separator} from '@/components/ui/separator';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import {computeLayout} from '../../shared/layout';
import {GRID_PRESETS} from './lib/gridPresets';
import {
    CHROME_HEIGHT,
    CELL_CHROME_HEIGHT,
    CONFIG_PANEL_HEIGHT,
    TOOLBAR_ROW_HEIGHT,
    DEFAULT_GRID_GAP,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
    DEFAULT_IP_ECHO_URL,
} from '../../shared/constants';
import {cn} from '@/lib/utils';
import {useCellOverlay} from './hooks/useCellOverlay';
import CellChrome from './CellChrome';
import ConfigPanel from './ConfigPanel';
import ParkedTray from './ParkedTray';
import type {RowEntry, ExportFormat} from './ConfigPanel';
import type {
    GridStatePayload,
    CellInfo,
    CellNavStatePayload,
    CellStatus,
    CellProxyVerifiedPayload,
    ParkedCellInfo,
    StatsPayload,
} from '../../shared/types';

const DEFAULT_COLS = 3;
const DEFAULT_ROWS = 2;

// Batch launch defaults — will become user-configurable in the settings panel
const LAUNCH_CONCURRENCY = 5; // max parallel sessions per wave
const LAUNCH_DELAY_MS = 300; // ms between waves (prevents proxy rate-limit hits)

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

export default function App(): JSX.Element {
    const {width, height} = useWindowSize();
    const [gridState, setGridState] = useState<GridStatePayload>({
        rows: DEFAULT_ROWS,
        cols: DEFAULT_COLS,
        gap: DEFAULT_GRID_GAP,
        cells: [],
    });
    const [rowInput, setRowInput] = useState(String(DEFAULT_ROWS));
    const [colInput, setColInput] = useState(String(DEFAULT_COLS));
    const [proxyLine, setProxyLine] = useState('');
    const [launchUrl, setLaunchUrl] = useState('https://example.com');
    const [navStates, setNavStates] = useState<
        Map<number, CellNavStatePayload>
    >(new Map());
    const [slotStatuses, setSlotStatuses] = useState<Map<number, CellStatus>>(
        new Map(),
    );
    const [proxyVerified, setProxyVerified] = useState<
        Map<number, CellProxyVerifiedPayload>
    >(new Map());
    const [parkedCells, setParkedCells] = useState<ParkedCellInfo[]>([]);
    // Open by default — the config panel is the primary workflow entry point
    const [panelOpen, setPanelOpen] = useState(true);
    const [stats, setStats] = useState<StatsPayload>({cpuPercent: 0, ramMb: 0});
    const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
    const [chromeVisible, setChromeVisible] = useState(true);
    const [isMaximized, setIsMaximized] = useState(false);
    const [showProxyLabels, setShowProxyLabels] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settingsIpEchoUrl, setSettingsIpEchoUrl] =
        useState(DEFAULT_IP_ECHO_URL);
    const overlayPresets = useCellOverlay();
    type MenuId = 'file' | 'edit' | 'grid' | 'view' | 'help'
    const [openMenu, setOpenMenu] = useState<MenuId | null>(null)
    // "Engaged" = the user clicked a menu and the menu bar is now in active mode,
    // where hovering a sibling trigger switches to it. A ref (not state) so it
    // survives the brief gap while one menu closes and the next opens.
    const menuEngagedRef = useRef(false)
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
    >(null);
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
        () => window.panoptly.on.cellHover((d) => setHoveredSlot(d.slotIndex)),
        [],
    );

    const openSettings = useCallback(async () => {
        await window.panoptly.hideCells();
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
            setRowInput(String(d.rows));
            setColInput(String(d.cols));
        });
        return window.panoptly.on.gridStateUpdate((d) => {
            setGridState(d);
            setRowInput(String(d.rows));
            setColInput(String(d.cols));
        });
    }, []);

    useEffect(
        () =>
            window.panoptly.on.cellNavState((d) => {
                setNavStates((prev) => new Map(prev).set(d.slotIndex, d));
                if (!d.isLoading) {
                    setSlotStatuses((prev) => {
                        const cur = prev.get(d.slotIndex);
                        // Resolve any in-progress or errored status once loading is confirmed done
                        if (
                            cur === 'loading' ||
                            cur === 'dead' ||
                            cur === 'error'
                        ) {
                            return new Map(prev).set(d.slotIndex, 'live');
                        }
                        return prev;
                    });
                }
            }),
        [],
    );

    useEffect(
        () =>
            window.panoptly.on.cellStatusUpdate((d) => {
                const idx = parseInt(d.cellId.replace('cell-', ''), 10);
                if (!isNaN(idx))
                    setSlotStatuses((prev) => new Map(prev).set(idx, d.status));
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

    // Sync initial panel height to main process (panel starts open)
    useEffect(() => {
        window.panoptly.panel.setHeight(CONFIG_PANEL_HEIGHT);
    }, []);

    useEffect(
        () =>
            window.panoptly.on.parkedTrayUpdate((d) => setParkedCells(d.cells)),
        [],
    );
    useEffect(() => window.panoptly.on.statsUpdate((d) => setStats(d)), []);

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

    // Status summary counts — only count slots with an active WebContentsView
    // (cellMap.state === 'live'). Slots that were closed still have stale entries
    // in slotStatuses; filtering on cellMap prevents phantom "live" counts.
    const statusCounts = {
        live: [...slotStatuses.entries()].filter(
            ([slot, s]) => s === 'live' && cellMap.get(slot)?.state === 'live',
        ).length,
        loading: [...slotStatuses.entries()].filter(
            ([slot, s]) =>
                s === 'loading' && cellMap.get(slot)?.state === 'live',
        ).length,
        dead: [...slotStatuses.entries()].filter(
            ([slot, s]) =>
                (s === 'dead' || s === 'error') &&
                cellMap.get(slot)?.state === 'live',
        ).length,
    };

    // ── Actions ────────────────────────────────────────────────────────────

    const applyGridSize = useCallback((): void => {
        const rows = Math.max(
            1,
            Math.min(parseInt(rowInput, 10) || DEFAULT_ROWS, 20),
        );
        const cols = Math.max(
            1,
            Math.min(parseInt(colInput, 10) || DEFAULT_COLS, 30),
        );
        window.panoptly.grid.setSize(rows, cols);
    }, [rowInput, colInput]);

    const launchSlot = useCallback(
        (slotIndex: number): void => {
            window.panoptly.cell.launch(slotIndex, proxyLine, launchUrl);
        },
        [proxyLine, launchUrl],
    );

    // Quick Launch — uses staggered batch so all slots don't hit proxies at t=0
    const quickLaunch = useCallback((): void => {
        const total = gridState.rows * gridState.cols;
        const toLaunch: {slotIndex: number; proxyLine: string; url: string}[] =
            [];

        for (let i = 0; i < total; i++) {
            if (proxyLine.trim()) {
                toLaunch.push({slotIndex: i, proxyLine, url: launchUrl});
            } else {
                const state = cellMap.get(i)?.state;
                if (!state || state === 'empty')
                    toLaunch.push({
                        slotIndex: i,
                        proxyLine: '',
                        url: launchUrl,
                    });
                else window.panoptly.cell.loadUrl(i, launchUrl); // navigate-only: no session change needed, no stagger
            }
        }

        if (toLaunch.length > 0) {
            window.panoptly.launchBatch({
                items: toLaunch,
                concurrency: LAUNCH_CONCURRENCY,
                delayMs: LAUNCH_DELAY_MS,
            });
        }
    }, [proxyLine, launchUrl, gridState.rows, gridState.cols, cellMap]);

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
                    concurrency: LAUNCH_CONCURRENCY,
                    delayMs: LAUNCH_DELAY_MS,
                });
            }
        },
        [cellMap],
    );

    // ── Export (wired from File menu → ConfigPanel) ─────────────────────────

    const exportHandlerRef = useRef<((format: ExportFormat) => void) | null>(
        null,
    );

    const registerExport = useCallback(
        (fn: ((format: ExportFormat) => void) | null): void => {
            exportHandlerRef.current = fn;
        },
        [],
    );

    const handleExport = useCallback((format: ExportFormat): void => {
        if (!exportHandlerRef.current) {
            toast.error('Open the Config panel to export data');
            return;
        }
        exportHandlerRef.current(format);
    }, []);

    useEffect(
        () =>
            window.panoptly.on.triggerExport((f) =>
                handleExport(f as ExportFormat),
            ),
        [handleExport],
    );

    const saveSettings = useCallback((): void => {
        const next = settingsIpEchoUrl.trim() || DEFAULT_IP_ECHO_URL;
        setSettingsIpEchoUrl(next);
        window.panoptly.settings.setIpEchoUrl(next);
        closeSettings();
    }, [settingsIpEchoUrl, closeSettings]);

    const togglePanel = useCallback((): void => {
        const next = !panelOpen;
        setPanelOpen(next);
        window.panoptly.panel.setHeight(
            next ? (panelHeightOverride ?? CONFIG_PANEL_HEIGHT) : 0,
        );
    }, [panelOpen, panelHeightOverride]);

    const startDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            const currentH = panelHeightOverride ?? CONFIG_PANEL_HEIGHT;
            dragRef.current = {startY: e.clientY, startH: currentH};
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
                setPanelHeightOverride(newH);
                window.panoptly.panel.setHeight(newH);
            };
            const onUp = (): void => {
                dragRef.current = null;
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [panelHeightOverride, height],
    );

    // ── Layout ─────────────────────────────────────────────────────────────

    const currentPanelHeight = panelOpen
        ? (panelHeightOverride ?? CONFIG_PANEL_HEIGHT)
        : 0;
    const cellAreaHeight = height - CHROME_HEIGHT - currentPanelHeight;
    const gridTopOffset =
        (panelOpen ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;

    const slotRects = computeLayout(
        Array(gridState.cols).fill(1),
        Array(gridState.rows).fill(1),
        gridState.gap,
        width - GRID_OUTER_PAD * 2,
        cellAreaHeight - gridTopOffset - GRID_OUTER_PAD,
    );

    return (
        <TooltipProvider delayDuration={700}>
            <div className='relative w-screen h-screen overflow-hidden bg-background'>
                {/* ── Toolbar — two rows, frameless custom titlebar ────── */}
                <div
                    className='absolute top-0 left-0 right-0 z-10 flex flex-col'
                    style={
                        {
                            backdropFilter: 'blur(16px) saturate(160%)',
                            background: 'hsl(0 0% 9% / 0.96)',
                            borderBottom: '1px solid hsl(0 0% 18%)',
                            height: CHROME_HEIGHT,
                            WebkitAppRegion: 'drag',
                        } as React.CSSProperties
                    }
                >
                    {/* ── ROW 1: Logo + Menus + Quick Launch + CPU/RAM + Window controls ── */}
                    <div
                        className='flex items-center shrink-0'
                        style={{height: TOOLBAR_ROW_HEIGHT}}
                    >
                        {/* Logo + native menus */}
                        <div
                            className='flex items-center shrink-0 h-full'
                            style={
                                {
                                    WebkitAppRegion: 'no-drag',
                                } as React.CSSProperties
                            }
                        >
                            <div className='px-3 select-none'>
                                <span className='font-bold text-[13px] tracking-tight'>
                                    <span className='text-primary'>Pan</span>
                                    <span className='text-foreground'>
                                        optly
                                    </span>
                                </span>
                            </div>
                            {/* File menu */}
                            <DropdownMenu modal={false} open={openMenu === 'file'} onOpenChange={(o) => onMenuOpenChange('file', o)}>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className='px-3 h-full text-[13px] text-muted-foreground hover:text-foreground hover:bg-white/5 outline-none'
                                        onMouseEnter={() => switchMenu('file')}
                                    >
                                        File
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align='start'
                                    className='w-56 text-[13px]'
                                    onCloseAutoFocus={(e) => e.preventDefault()}
                                >
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.session.save()
                                        }
                                    >
                                        Save Session <Kbd k='Ctrl+S' />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.session.load()
                                        }
                                    >
                                        Load Session <Kbd k='Ctrl+O' />
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuSub>
                                        <DropdownMenuSubTrigger className='text-[13px]'>
                                            Export
                                        </DropdownMenuSubTrigger>
                                        <DropdownMenuSubContent className='w-56 text-[13px]'>
                                            <DropdownMenuItem
                                                onClick={() =>
                                                    handleExport('csv-all')
                                                }
                                            >
                                                Export CSV (all rows)
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() =>
                                                    handleExport('csv-live')
                                                }
                                            >
                                                Export CSV (live only)
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() =>
                                                    handleExport('tsv-all')
                                                }
                                            >
                                                Export TSV (all rows)
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() =>
                                                    handleExport('json-all')
                                                }
                                            >
                                                Export JSON (all rows)
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                onClick={() =>
                                                    handleExport('copy-ips')
                                                }
                                            >
                                                Copy IPs to clipboard{' '}
                                                <Kbd k='Ctrl+Shift+I' />
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() =>
                                                    handleExport('copy-tsv')
                                                }
                                            >
                                                Copy as TSV
                                            </DropdownMenuItem>
                                        </DropdownMenuSubContent>
                                    </DropdownMenuSub>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.window.close()
                                        }
                                    >
                                        Quit
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Edit menu */}
                            <DropdownMenu modal={false} open={openMenu === 'edit'} onOpenChange={(o) => onMenuOpenChange('edit', o)}>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className='px-3 h-full text-[13px] text-muted-foreground hover:text-foreground hover:bg-white/5 outline-none'
                                        onMouseEnter={() => switchMenu('edit')}
                                    >
                                        Edit
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align='start'
                                    className='w-52 text-[13px]'
                                    onCloseAutoFocus={(e) => e.preventDefault()}
                                >
                                    <DropdownMenuItem
                                        onClick={() => { void openSettings(); }}
                                    >
                                        Settings… <Kbd k='Ctrl+,' />
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Grid menu */}
                            <DropdownMenu modal={false} open={openMenu === 'grid'} onOpenChange={(o) => onMenuOpenChange('grid', o)}>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className='px-3 h-full text-[13px] text-muted-foreground hover:text-foreground hover:bg-white/5 outline-none'
                                        onMouseEnter={() => switchMenu('grid')}
                                    >
                                        Grid
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align='start'
                                    className='w-60 text-[13px]'
                                    onCloseAutoFocus={(e) => e.preventDefault()}
                                >
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.verifyAll()
                                        }
                                    >
                                        Verify All Proxies{' '}
                                        <Kbd k='Ctrl+Shift+E' />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.reloadAll('normal')
                                        }
                                    >
                                        Reload All Cells{' '}
                                        <Kbd k='Ctrl+Shift+R' />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.reloadAll('hard')
                                        }
                                    >
                                        Hard Reload All
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() => {
                                            setRowInput('1');
                                            setColInput('1');
                                            window.panoptly.grid.setSize(1, 1);
                                        }}
                                    >
                                        1×1 Grid <Kbd k='Ctrl+1' />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => {
                                            setRowInput('2');
                                            setColInput('3');
                                            window.panoptly.grid.setSize(2, 3);
                                        }}
                                    >
                                        2×3 Grid (default) <Kbd k='Ctrl+2' />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => {
                                            setRowInput('3');
                                            setColInput('4');
                                            window.panoptly.grid.setSize(3, 4);
                                        }}
                                    >
                                        3×4 Grid <Kbd k='Ctrl+3' />
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => {
                                            setRowInput('5');
                                            setColInput('6');
                                            window.panoptly.grid.setSize(5, 6);
                                        }}
                                    >
                                        5×6 Grid (bulk) <Kbd k='Ctrl+6' />
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* View menu */}
                            <DropdownMenu modal={false} open={openMenu === 'view'} onOpenChange={(o) => onMenuOpenChange('view', o)}>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className='px-3 h-full text-[13px] text-muted-foreground hover:text-foreground hover:bg-white/5 outline-none'
                                        onMouseEnter={() => switchMenu('view')}
                                    >
                                        View
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align='start'
                                    className='w-52 text-[13px]'
                                    onCloseAutoFocus={(e) => e.preventDefault()}
                                >
                                    <DropdownMenuItem
                                        onClick={() =>
                                            setShowProxyLabels((s) => !s)
                                        }
                                    >
                                        {showProxyLabels ? '✓ ' : ''}Proxy
                                        Labels
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => {
                                            const next = !chromeVisible;
                                            setChromeVisible(next);
                                            void window.panoptly.setCellChromeVisible(
                                                next,
                                            );
                                        }}
                                    >
                                        {chromeVisible ? '✓ ' : ''}Cell
                                        Browser Bars
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.window.toggleFullScreen()
                                        }
                                    >
                                        Toggle Fullscreen
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Help menu */}
                            <DropdownMenu modal={false} open={openMenu === 'help'} onOpenChange={(o) => onMenuOpenChange('help', o)}>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        className='px-3 h-full text-[13px] text-muted-foreground hover:text-foreground hover:bg-white/5 outline-none'
                                        onMouseEnter={() => switchMenu('help')}
                                    >
                                        Help
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align='start'
                                    className='w-52 text-[13px]'
                                    onCloseAutoFocus={(e) => e.preventDefault()}
                                >
                                    <DropdownMenuItem
                                        onClick={() =>
                                            window.panoptly.openHelp()
                                        }
                                    >
                                        User Guide <Kbd k='F1' />
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        <Separator
                            orientation='vertical'
                            className='h-4 mx-1 shrink-0'
                            style={
                                {
                                    WebkitAppRegion: 'no-drag',
                                } as React.CSSProperties
                            }
                        />

                        <div className='flex-1 min-w-0' />

                        {/* Status pills */}
                        {statusCounts.live +
                            statusCounts.loading +
                            statusCounts.dead >
                            0 && (
                            <div
                                className='flex items-center gap-1.5 text-[11px] tabular-nums shrink-0 mr-2'
                                style={
                                    {
                                        WebkitAppRegion: 'no-drag',
                                    } as React.CSSProperties
                                }
                            >
                                {statusCounts.live > 0 && (
                                    <Tip
                                        content={`${statusCounts.live} cell${statusCounts.live !== 1 ? 's' : ''} fully loaded and running`}
                                    >
                                        <span className='inline-flex items-center gap-1 rounded px-2 py-0.5 bg-[hsl(var(--success))]/12 text-[hsl(var(--success))] border border-[hsl(var(--success))]/20 cursor-default'>
                                            ● {statusCounts.live} live
                                        </span>
                                    </Tip>
                                )}
                                {statusCounts.loading > 0 && (
                                    <Tip
                                        content={`${statusCounts.loading} cell${statusCounts.loading !== 1 ? 's' : ''} currently loading a page`}
                                    >
                                        <span className='inline-flex items-center gap-1 rounded px-2 py-0.5 bg-[hsl(var(--warning))]/12 text-[hsl(var(--warning))] border border-[hsl(var(--warning))]/20 status-pulse cursor-default'>
                                            ● {statusCounts.loading} loading
                                        </span>
                                    </Tip>
                                )}
                                {statusCounts.dead > 0 && (
                                    <Tip
                                        content={`${statusCounts.dead} cell${statusCounts.dead !== 1 ? 's' : ''} failed to load or encountered a navigation error`}
                                    >
                                        <span className='inline-flex items-center gap-1 rounded px-2 py-0.5 bg-destructive/12 text-destructive border border-destructive/20 cursor-default'>
                                            ● {statusCounts.dead} dead
                                        </span>
                                    </Tip>
                                )}
                            </div>
                        )}

                        {/* CPU / RAM — bright enough to read at a glance */}
                        <Tip content='Panoptly process CPU and RAM usage — includes all active browser cells'>
                            <span
                                className='text-[12px] text-muted-foreground tabular-nums select-none shrink-0 mr-4 cursor-default'
                                style={
                                    {
                                        WebkitAppRegion: 'no-drag',
                                    } as React.CSSProperties
                                }
                            >
                                CPU&nbsp;{stats.cpuPercent.toFixed(1)}
                                %&nbsp;·&nbsp;RAM&nbsp;{stats.ramMb.toFixed(0)}
                                MB
                            </span>
                        </Tip>

                        {/* Fullscreen + window controls — flush right edge */}
                        <Separator
                            orientation='vertical'
                            className='h-4 mx-1 shrink-0'
                            style={
                                {
                                    WebkitAppRegion: 'no-drag',
                                } as React.CSSProperties
                            }
                        />

                        <button
                            onClick={() =>
                                window.panoptly.window.toggleFullScreen()
                            }
                            title='Full screen'
                            className='flex items-center justify-center w-14 h-full text-muted-foreground hover:text-foreground hover:bg-white/5'
                            style={
                                {
                                    WebkitAppRegion: 'no-drag',
                                } as React.CSSProperties
                            }
                        >
                            <Fullscreen className='h-4 w-4' />
                        </button>

                        <div
                            className='flex items-center self-stretch shrink-0 border-l border-border/20'
                            style={
                                {
                                    WebkitAppRegion: 'no-drag',
                                } as React.CSSProperties
                            }
                        >
                            <button
                                onClick={() =>
                                    window.panoptly.window.minimize()
                                }
                                className='flex items-center justify-center w-14 h-full text-muted-foreground hover:text-foreground hover:bg-white/5'
                            >
                                <Minus className='h-5 w-5' />
                            </button>
                            <button
                                onClick={() =>
                                    window.panoptly.window.maximize()
                                }
                                className='flex items-center justify-center w-14 h-full text-muted-foreground hover:text-foreground hover:bg-white/5'
                            >
                                {isMaximized ? (
                                    <Copy className='h-3.5 w-3.5' />
                                ) : (
                                    <Square className='h-3 w-3' />
                                )}
                            </button>
                            <button
                                onClick={() => window.panoptly.window.close()}
                                className='flex items-center justify-center w-14 h-full text-muted-foreground/60 hover:text-white hover:bg-red-600'
                            >
                                <WindowClose className='h-5 w-5' />
                            </button>
                        </div>
                    </div>

                    {/* ── ROW 2: Grid controls + Config toggle ─────────────── */}
                    <div
                        className='flex items-center px-3 gap-1.5 border-t border-border/20'
                        style={
                            {
                                height: TOOLBAR_ROW_HEIGHT,
                                WebkitAppRegion: 'no-drag',
                            } as React.CSSProperties
                        }
                    >
                        <Tip content='Grid rows — press Enter to apply'>
                            <span className='text-[12px] text-muted-foreground select-none font-medium'>
                                Rows
                            </span>
                        </Tip>
                        <Input
                            value={rowInput}
                            type='number'
                            min={1}
                            max={20}
                            onChange={(e) => setRowInput(e.target.value)}
                            onBlur={applyGridSize}
                            onKeyDown={(e) =>
                                e.key === 'Enter' && applyGridSize()
                            }
                            className='h-7 w-12 text-[12px] text-center px-1.5 focus-visible:ring-0'
                        />

                        <Tip content='Grid columns — press Enter to apply'>
                            <span className='text-[12px] text-muted-foreground select-none font-medium'>
                                Cols
                            </span>
                        </Tip>
                        <Input
                            value={colInput}
                            type='number'
                            min={1}
                            max={30}
                            onChange={(e) => setColInput(e.target.value)}
                            onBlur={applyGridSize}
                            onKeyDown={(e) =>
                                e.key === 'Enter' && applyGridSize()
                            }
                            className='h-7 w-12 text-[12px] text-center px-1.5 focus-visible:ring-0'
                        />

                        <Popover onOpenChange={overlayPresets}>
                            <PopoverTrigger asChild>
                                <Button
                                    size='xs'
                                    variant='ghost'
                                    className='gap-1 px-2 text-muted-foreground hover:text-foreground'
                                    title='Grid size presets'
                                >
                                    <Grip className='h-3.5 w-3.5' />
                                    <ChevronDown className='h-3 w-3' />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent align='start' className='w-64 p-3'>
                                <p className='text-[12px] font-semibold text-foreground mb-2'>
                                    Grid Presets
                                </p>
                                {(() => {
                                    const [hovered, setHovered] =
                                        React.useState<
                                            (typeof GRID_PRESETS)[0] | null
                                        >(null);
                                    return (
                                        <>
                                            <div className='grid grid-cols-4 gap-1.5'>
                                                {GRID_PRESETS.map((preset) => {
                                                    const isActive =
                                                        parseInt(rowInput) ===
                                                            preset.rows &&
                                                        parseInt(colInput) ===
                                                            preset.cols;
                                                    return (
                                                        <button
                                                            key={preset.label}
                                                            onMouseEnter={() =>
                                                                setHovered(
                                                                    preset,
                                                                )
                                                            }
                                                            onMouseLeave={() =>
                                                                setHovered(null)
                                                            }
                                                            onClick={() => {
                                                                setRowInput(
                                                                    String(
                                                                        preset.rows,
                                                                    ),
                                                                );
                                                                setColInput(
                                                                    String(
                                                                        preset.cols,
                                                                    ),
                                                                );
                                                                window.panoptly.grid.setSize(
                                                                    preset.rows,
                                                                    preset.cols,
                                                                );
                                                            }}
                                                            className={cn(
                                                                'flex flex-col items-center justify-center rounded-md border py-2.5 px-1.5 text-center cursor-pointer',
                                                                isActive
                                                                    ? 'border-primary bg-primary/10 text-primary'
                                                                    : 'border-border/50 bg-secondary/30 text-muted-foreground hover:border-border hover:text-foreground',
                                                            )}
                                                        >
                                                            <span className='text-[12px] font-semibold tabular-nums leading-none'>
                                                                {preset.label}
                                                            </span>
                                                            {preset.tag && (
                                                                <span className='text-[8px] text-amber-400/80 mt-0.5 leading-none'>
                                                                    {preset.tag}
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p
                                                className='text-[12px] text-muted-foreground min-h-[18px]'
                                                style={{
                                                    opacity: hovered ? 1 : 0,
                                                }}
                                            >
                                                {hovered
                                                    ? `${hovered.rows}r × ${hovered.cols}c — ${hovered.description}`
                                                    : ''}
                                            </p>
                                        </>
                                    );
                                })()}
                            </PopoverContent>
                        </Popover>

                        <Separator
                            orientation='vertical'
                            className='h-4 mx-0.5'
                        />

                        <Tip
                            content={
                                panelOpen
                                    ? 'Close config panel'
                                    : 'Open config panel — manage proxies and URLs'
                            }
                        >
                            <Button
                                size='xs'
                                variant={panelOpen ? 'secondary' : 'default'}
                                className='gap-1'
                                onClick={togglePanel}
                            >
                                {panelOpen ? (
                                    <Grid2x2 className='h-3 w-3' />
                                ) : (
                                    <LayoutGrid className='h-3 w-3' />
                                )}
                                {!panelOpen && (
                                    <span className='text-[12px]'>Config</span>
                                )}
                            </Button>
                        </Tip>

                        <Separator
                            orientation='vertical'
                            className='h-4 mx-0.5 shrink-0'
                        />

                        {/* Quick Launch */}
                        <div className='flex items-center gap-1.5 flex-1 min-w-0'>
                            <div className='flex items-center flex-1 min-w-0 rounded-md border border-border/60 bg-secondary/40 overflow-hidden h-7'>
                                <Input
                                    placeholder='proxy (user:pass@host:port)'
                                    value={proxyLine}
                                    onChange={(e) =>
                                        setProxyLine(e.target.value)
                                    }
                                    className='h-7 font-mono flex-1 min-w-0 text-[12px] bg-transparent border-0 shadow-none focus-visible:ring-0 px-2'
                                />
                                <div className='w-px h-4 bg-border/70 shrink-0' />
                                <Input
                                    placeholder='URL'
                                    value={launchUrl}
                                    onChange={(e) =>
                                        setLaunchUrl(e.target.value)
                                    }
                                    onKeyDown={(e) =>
                                        e.key === 'Enter' && quickLaunch()
                                    }
                                    className='h-7 font-mono flex-[2] min-w-0 text-[12px] bg-transparent border-0 shadow-none focus-visible:ring-0 px-2'
                                />
                            </div>
                            <Button
                                size='xs'
                                onClick={quickLaunch}
                                className='gap-1.5 shrink-0 h-7 text-[12px] px-3'
                            >
                                <Zap className='h-3.5 w-3.5' /> Quick Launch
                            </Button>
                        </div>
                    </div>
                </div>

                {/* ── Config panel + drag handle ──────────────────────────── */}
                {panelOpen && (
                    <>
                        <div
                            className='absolute left-0 right-0 z-[9]'
                            style={{
                                top: CHROME_HEIGHT,
                                height: currentPanelHeight,
                            }}
                        >
                            <ConfigPanel
                                totalSlots={gridState.rows * gridState.cols}
                                cells={gridState.cells}
                                navStates={navStates}
                                slotStatuses={slotStatuses}
                                proxyVerified={proxyVerified}
                                hoveredSlot={hoveredSlot}
                                onHoverSlot={setHoveredSlot}
                                onApply={handleApply}
                                onCloseCell={(slotIndex) =>
                                    window.panoptly.cell.close(slotIndex)
                                }
                                showProxyLabels={showProxyLabels}
                                onRegisterExport={registerExport}
                            />
                        </div>

                        {/* Drag handle — always visible, spans gap between panel and grid */}
                        <div
                            onMouseDown={startDrag}
                            className='absolute left-0 right-0 z-20 flex items-center justify-center cursor-ns-resize'
                            style={{
                                top: CHROME_HEIGHT + currentPanelHeight,
                                height: GRID_DRAG_HANDLE_HEIGHT,
                                background: 'hsl(0 0% 12%)',
                                borderTop: '1px solid hsl(0 0% 22%)',
                                borderBottom: '1px solid hsl(0 0% 22%)',
                            }}
                        >
                            <div className='flex items-center gap-0.5'>
                                {[0, 1, 2, 3, 4, 5].map((i) => (
                                    <div
                                        key={i}
                                        className='w-1 h-1 rounded-full bg-amber-500/70 hover:bg-amber-500'
                                    />
                                ))}
                            </div>
                        </div>
                    </>
                )}

                {/* ── Grid overlay ─────────────────────────────────────────── */}
                <div
                    className='absolute left-0 right-0 bottom-0'
                    style={{top: CHROME_HEIGHT + currentPanelHeight}}
                >
                    {slotRects.map((rect, i) => {
                        const info = cellMap.get(i);
                        const isLive = info?.state === 'live';
                        const isHovered = hoveredSlot === i;
                        return (
                            <div
                                key={i}
                                onMouseEnter={() => setHoveredSlot(i)}
                                onMouseLeave={() => setHoveredSlot(null)}
                                style={{
                                    position: 'absolute',
                                    left: rect.x + GRID_OUTER_PAD,
                                    top: rect.y + gridTopOffset,
                                    width: rect.width,
                                    height: rect.height,
                                }}
                                className={cn(
                                    'flex flex-col box-border relative overflow-hidden rounded-md border border-border',
                                    isLive ? 'bg-background' : 'bg-card',
                                    isHovered
                                        ? 'ring-2 ring-amber-400 ring-offset-0 shadow-[0_0_24px_-2px_rgb(251_191_36_/_0.3)] z-[2]'
                                        : 'z-[1]',
                                )}
                            >
                                {/* Muted badge + proxy label — live cells only */}
                                {isLive && (info?.muted || info?.label) && (
                                    <div className='absolute top-1.5 right-1.5 flex flex-col items-end gap-0.5 z-10 pointer-events-none select-none max-w-[60%]'>
                                        {info?.muted && (
                                            <VolumeX className='h-2.5 w-2.5 text-amber-400/50' />
                                        )}
                                        {info?.label && (
                                            <span className='text-[9px] text-amber-400/60 leading-none truncate italic'>
                                                {info.label}
                                            </span>
                                        )}
                                    </div>
                                )}

                                {/* CellChrome bar — live + chrome visible */}
                                {isLive && chromeVisible && (
                                    <CellChrome
                                        slotIndex={i}
                                        navState={navStates.get(i)}
                                        proxyVerified={proxyVerified.get(i)}
                                        muted={info?.muted ?? false}
                                        hasProxy={!!info?.proxy?.raw}
                                    />
                                )}

                                {/* Empty cell — full-height clickable launch area */}
                                {!isLive && (
                                    <div
                                        className='flex-1 flex flex-col items-center justify-center gap-3 cursor-pointer select-none'
                                        onClick={() => launchSlot(i)}
                                    >
                                        <div className='w-9 h-9 rounded-lg border border-dashed border-amber-500/30 flex items-center justify-center'>
                                            <Plus className='h-4 w-4 text-amber-500/50' />
                                        </div>
                                        {i === 0 && occupiedSlots.size === 0 && (
                                            <p className='text-[10px] text-muted-foreground/40 text-center leading-relaxed'>
                                                Open Config to add proxies,<br />
                                                or click to quick-launch
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* ── Parked tray ──────────────────────────────────────────── */}
                <ParkedTray
                    cells={parkedCells}
                    totalSlots={gridState.rows * gridState.cols}
                    occupiedSlots={occupiedSlots}
                />

                {/* Toast notifications — bottom-right, dark theme matching the app */}
                {settingsOpen && (
                    <div
                        className='fixed inset-0 z-50 flex items-center justify-center bg-black/45'
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget)
                                closeSettings();
                        }}
                    >
                        <div
                            className='w-[440px] max-w-[calc(100vw-32px)] rounded-md border border-border bg-popover text-popover-foreground shadow-xl'
                            role='dialog'
                            aria-modal='true'
                            aria-labelledby='settings-title'
                        >
                            <div className='flex h-10 items-center justify-between border-b border-border px-3.5'>
                                <h2
                                    id='settings-title'
                                    className='text-[13px] font-semibold'
                                >
                                    Settings
                                </h2>
                                <button
                                    onClick={closeSettings}
                                    className='flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-white/5 hover:text-foreground'
                                    title='Close settings'
                                >
                                    <WindowClose className='h-4 w-4' />
                                </button>
                            </div>
                            <div className='space-y-3 px-4 py-4'>
                                <label
                                    htmlFor='ip-echo-url'
                                    className='block text-[13px] font-medium text-foreground'
                                >
                                    IP Echo URL
                                </label>
                                <Input
                                    id='ip-echo-url'
                                    value={settingsIpEchoUrl}
                                    onChange={(e) =>
                                        setSettingsIpEchoUrl(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') saveSettings();
                                        if (e.key === 'Escape')
                                            closeSettings();
                                    }}
                                    className='font-mono'
                                    autoFocus
                                />
                                <p className='text-[12px] leading-relaxed text-muted-foreground'>
                                    Used through each cell's proxy to verify the
                                    exit IP. The endpoint must return JSON with
                                    an ip field.
                                </p>
                            </div>
                            <div className='flex justify-end gap-2 border-t border-border bg-muted/20 px-4 py-3'>
                                <Button
                                    variant='outline'
                                    size='xs'
                                    onClick={() =>
                                        setSettingsIpEchoUrl(
                                            DEFAULT_IP_ECHO_URL,
                                        )
                                    }
                                >
                                    Reset
                                </Button>
                                <Button
                                    variant='outline'
                                    size='xs'
                                    onClick={closeSettings}
                                >
                                    Cancel
                                </Button>
                                <Button size='xs' onClick={saveSettings}>
                                    Save
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                <Toaster
                    position='bottom-right'
                    theme='dark'
                    toastOptions={{
                        style: {
                            background: 'hsl(0 0% 15%)',
                            border: '1px solid hsl(0 0% 26%)',
                            color: 'hsl(0 0% 82%)',
                            fontSize: '13px',
                        },
                    }}
                />
            </div>
        </TooltipProvider>
    );
}

function Kbd({k}: {k: string}): JSX.Element {
    return (
        <span className='ml-auto pl-6 text-[12px] opacity-50 shrink-0'>{k}</span>
    );
}

function Tip({
    content,
    children,
}: {
    content: React.ReactNode;
    children: React.ReactElement;
}): JSX.Element {
    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent className='max-w-56'>{content}</TooltipContent>
        </Tooltip>
    );
}
