import React, {useEffect, useState, useCallback, useRef, useMemo} from 'react';
import {Toaster, toast} from 'sonner';
import {VolumeX, X as WindowClose, Plus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {TooltipProvider} from '@/components/ui/tooltip';
import {computeLayout} from '../../shared/layout';
import {
    CHROME_HEIGHT,
    CELL_CHROME_HEIGHT,
    CONFIG_PANEL_HEIGHT,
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
import {AppShell} from './shell/AppShell';
import type {RowEntry, ExportFormat} from './ConfigPanel';
import type {
    GridStatePayload,
    CellInfo,
    CellNavStatePayload,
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
    const [proxyLine, setProxyLine] = useState('');
    const [launchUrl, setLaunchUrl] = useState('https://example.com');
    const [navStates, setNavStates] = useState<
        Map<number, CellNavStatePayload>
    >(new Map());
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

    // Status summary counts — derived from the authoritative grid state, which
    // main pushes on every status change (including park/restore). Only count
    // slots with an active WebContentsView (state === 'live').
    const liveCells = [...cellMap.values()].filter((c) => c.state === 'live');
    const statusCounts = {
        live: liveCells.filter((c) => c.status === 'live').length,
        loading: liveCells.filter((c) => c.status === 'loading').length,
        dead: liveCells.filter((c) => c.status === 'dead' || c.status === 'error')
            .length,
    };

    // ── Actions ────────────────────────────────────────────────────────────

    // Imperative grid resize used by the shell (SpinButtons, presets, menu).
    // Clamps to valid bounds and pushes to the main process.
    const setGridSize = useCallback((rows: number, cols: number): void => {
        const r = Math.max(1, Math.min(rows || DEFAULT_ROWS, 20));
        const c = Math.max(1, Math.min(cols || DEFAULT_COLS, 30));
        window.panoptly.grid.setSize(r, c);
    }, []);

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
                {/* ── App shell — Fluent title bar + command bar ──────────── */}
                <AppShell
                    rows={gridState.rows}
                    cols={gridState.cols}
                    setGridSize={setGridSize}
                    proxyLine={proxyLine}
                    launchUrl={launchUrl}
                    onProxyLineChange={setProxyLine}
                    onLaunchUrlChange={setLaunchUrl}
                    quickLaunch={quickLaunch}
                    panelOpen={panelOpen}
                    togglePanel={togglePanel}
                    showProxyLabels={showProxyLabels}
                    onToggleProxyLabels={() => setShowProxyLabels((s) => !s)}
                    chromeVisible={chromeVisible}
                    onToggleChrome={() => {
                        const next = !chromeVisible;
                        setChromeVisible(next);
                        void window.panoptly.setCellChromeVisible(next);
                    }}
                    isMaximized={isMaximized}
                    stats={stats}
                    statusCounts={statusCounts}
                    openMenu={openMenu}
                    onMenuOpenChange={onMenuOpenChange}
                    switchMenu={switchMenu}
                    onPresetsOpenChange={overlayPresets}
                    handleExport={handleExport}
                    openSettings={() => {
                        void openSettings();
                    }}
                />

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

