import {
    useState,
    useEffect,
    useLayoutEffect,
    useRef,
    useCallback,
    useMemo,
} from 'react';
import {toast} from './toast/Toaster';
import {tokens} from '@fluentui/react-components';
import {parseProxyLine} from '../../shared/proxyParser';
import {useCellOverlay} from './hooks/useCellOverlay';
import {buildExportRows, formatResults, type ResultsExportSpec} from './lib/exportData';
// C24 POC branch — render the DataGrid version (drop-in, same props). Swap back
// to ./config/ProxyTable to compare against the keeper.
import {ProxyTableGrid as ProxyTable} from './config/ProxyTableGrid';
import {ConfigToolbar} from './config/ConfigToolbar';
import type {TableColumnPrefs} from './lib/uiState';

// ExportFormat is defined once in the shared menu-command source (C4); import it
// for local use and re-export it for the existing call sites (App, AppShell).
import type { ExportFormat } from '../../shared/menuCommands';
export type { ExportFormat };
import type {
    CellStatus,
    CellInfo,
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    ProxyConfig,
    ReloadMode,
} from '../../shared/types';

export interface RowEntry {
    slotIndex: number;
    proxy: ProxyConfig | null;
    url: string;
    status: CellStatus;
}

interface Props {
    totalSlots: number;
    cells: CellInfo[];
    navStates: Map<number, CellNavStatePayload>;
    proxyVerified: Map<number, CellProxyVerifiedPayload>;
    hoveredSlot: number | null;
    onHoverSlot: (slot: number | null) => void;
    onApply: (rows: RowEntry[]) => void;
    onCloseCell: (slotIndex: number) => void;
    showProxyLabels: boolean;
    soloedSlot: number | null;
    cellStats: Map<number, {ramMb: number; cpuPercent: number}>;
    tableColumns: TableColumnPrefs;
    onTableColumnsChange: React.Dispatch<React.SetStateAction<TableColumnPrefs>>;
    launchConcurrency: number;
    launchDelayMs: number;
    onRegisterExport?: (fn: ((spec: ResultsExportSpec) => void) | null) => void;
}

type SortCol = '#' | 'proxyStatus' | 'browserStatus' | 'url';
type SortDir = 'asc' | 'desc';

// ── Main component ─────────────────────────────────────────────────────────

export default function ConfigPanel({
    totalSlots,
    cells,
    navStates,
    proxyVerified,
    hoveredSlot,
    onHoverSlot,
    onApply,
    onCloseCell,
    showProxyLabels,
    soloedSlot,
    cellStats,
    tableColumns,
    onTableColumnsChange,
    launchConcurrency,
    launchDelayMs,
    onRegisterExport,
}: Props): JSX.Element {
    const [proxyValues, setProxyValues] = useState<string[]>([]);
    const [labelValues, setLabelValues] = useState<string[]>([]); // per-slot proxy nicknames
    const [urlValues, setUrlValues] = useState<string[]>([]);
    // Local editing state for URL inputs — prevents React controlled-input focus loss
    // when allRows recomputes mid-keystroke (the standard "uncontrolled while focused" pattern)
    const [urlEditing, setUrlEditing] = useState<Map<number, string>>(
        new Map(),
    );
    const [importProxyText, setImportProxyText] = useState('');
    const [importUrlText, setImportUrlText] = useState('');
    const [sortCol, setSortCol] = useState<SortCol>('#');
    const [sortDir, setSortDir] = useState<SortDir>('asc');
    const [filterProxyStatus, setFilterProxyStatus] = useState<string[]>([]);
    const [filterBrowserStatus, setFilterBrowserStatus] = useState<string[]>(
        [],
    );
    const [filterUrl, setFilterUrl] = useState<string[]>([]);
    // Exit IP and Location are separate filters now (C4 — each column filterable);
    // filterProxy filters on the proxy endpoint (host:port).
    const [filterIp, setFilterIp] = useState<string[]>([]);
    const [filterGeo, setFilterGeo] = useState<string[]>([]);
    const [filterProxy, setFilterProxy] = useState<string[]>([]);
    const [compactBatchActions, setCompactBatchActions] = useState(false);
    const toolbarRef = useRef<HTMLDivElement>(null);
    const expandedToolbarWidthRef = useRef(0);
    useEffect(() => {
        const grow = (arr: string[]): string[] => {
            const n = [...arr];
            while (n.length < totalSlots) n.push('');
            return n.slice(0, totalSlots);
        };
        setProxyValues((prev) => grow(prev));
        setLabelValues((prev) => grow(prev));
        setUrlValues((prev) => grow(prev));
    }, [totalSlots]);

    useLayoutEffect(() => {
        const toolbar = toolbarRef.current;
        if (!toolbar) return;

        const measure = (): void => {
            const needsCompact = toolbar.scrollWidth > toolbar.clientWidth + 1;

            if (!compactBatchActions) {
                expandedToolbarWidthRef.current = Math.max(
                    expandedToolbarWidthRef.current,
                    toolbar.scrollWidth,
                );
                if (needsCompact) setCompactBatchActions(true);
                return;
            }

            if (toolbar.clientWidth >= expandedToolbarWidthRef.current)
                setCompactBatchActions(false);
        };

        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(toolbar);
        return () => observer.disconnect();
    }, [compactBatchActions, totalSlots, showProxyLabels]);

    // NOTE: the import textareas are seeded from the table when the popover OPENS
    // (see overlayProxy / overlayUrl below). We intentionally do NOT keep them
    // continuously synced to the table — doing so clobbered a fresh paste/file
    // import the moment Apply updated the table (the box would "revert").

    // When cells are updated (e.g. after a session load), seed labelValues from
    // any labels that came back through GridStatePayload → CellInfo.label
    useEffect(() => {
        const hasLabels = cells.some((c) => c.label);
        if (!hasLabels) return;
        setLabelValues((prev) => {
            const next = [...prev];
            while (next.length < totalSlots) next.push('');
            cells.forEach((c) => {
                if (c.label && next[c.slotIndex] === '')
                    next[c.slotIndex] = c.label;
            });
            return next.slice(0, totalSlots);
        });
    }, [cells]);

    // Seed a live cell's proxy into its (empty) field only the FIRST time we see
    // that slot go live — so a proxy the user deliberately clears doesn't keep
    // coming back. A slot that's parked/closed is forgotten, so a relaunch
    // re-seeds. (Previously this re-filled any empty field on every cells update,
    // which fought manual clears on live cells.)
    const knownLiveRef = useRef<Set<number>>(new Set());
    useEffect(() => {
        const liveSlots = new Set(
            cells.filter((c) => c.state === 'live').map((c) => c.slotIndex),
        );
        const toSeed = cells.filter(
            (c) =>
                c.state === 'live' &&
                c.proxy?.raw &&
                !knownLiveRef.current.has(c.slotIndex),
        );
        knownLiveRef.current = liveSlots;
        if (toSeed.length === 0) return;
        setProxyValues((prev) => {
            const next = [...prev];
            while (next.length < totalSlots) next.push('');
            let changed = false;
            for (const c of toSeed) {
                if (next[c.slotIndex] === '' && c.proxy?.raw) {
                    next[c.slotIndex] = c.proxy.raw;
                    changed = true;
                }
            }
            return changed ? next.slice(0, totalSlots) : prev;
        });
    }, [cells, totalSlots]);

    useEffect(() => {
        setUrlValues((prev) => {
            const next = [...prev];
            let changed = false;
            while (next.length < totalSlots) next.push('');
            for (const [slotIndex, nav] of navStates) {
                if (!nav.url || nav.url === 'about:blank') continue;
                if (next[slotIndex] === '') {
                    next[slotIndex] = nav.url;
                    changed = true;
                }
            }
            const sliced = next.slice(0, totalSlots);
            return changed || sliced.length !== prev.length ? sliced : prev;
        });
    }, [navStates, totalSlots]);

    const [applyLoading, setApplyLoading] = useState(false);
    const [closeAllConfirm, setCloseAllConfirm] = useState(false);
    const overlayReloadAll = useCellOverlay();
    const overlayColumns = useCellOverlay();
    // N6 — the filtered scope is computed later (it needs tableRows); mirror it into
    // refs so handleCloseAll (defined here) reads the current value on click.
    const scopedSlotsRef = useRef<number[]>([]);
    const anyFilterActiveRef = useRef(false);

    const handleCloseAll = (): void => {
        const slots = scopedSlotsRef.current;
        if (slots.length === 0) return;
        if (!closeAllConfirm) {
            setCloseAllConfirm(true);
            return;
        }
        setCloseAllConfirm(false);
        if (anyFilterActiveRef.current) slots.forEach((s) => window.panoptly.cell.close(s));
        else window.panoptly.closeAll();
        toast.warning(`Closed ${slots.length} cell${slots.length !== 1 ? 's' : ''}`);
    };

    const overlayProxy = useCellOverlay(() =>
        setImportProxyText(proxyValues.join('\n')),
    );
    const overlayUrl = useCellOverlay(() =>
        setImportUrlText(urlValues.join('\n')),
    );
    const overlayFilterProxy = useCellOverlay();
    const overlayFilterBrowser = useCellOverlay();
    const overlayFilterUrl = useCellOverlay();
    const overlayFilterIp = useCellOverlay();
    const overlayFilterGeo = useCellOverlay();
    const overlayFilterProxyEndpoint = useCellOverlay();

    const cellMap = useMemo(
        () => new Map(cells.map((c) => [c.slotIndex, c])),
        [cells],
    );

    const commitProxy = useCallback(
        (i: number, raw: string): void => {
            const proxy = parseProxyLine(raw);
            if (!raw.trim() || !proxy.valid) return;
            window.panoptly.cell.launch(
                i,
                raw,
                urlValues[i] || navStates.get(i)?.url || 'about:blank',
            );
        },
        [urlValues, navStates],
    );

    const commitUrl = useCallback(
        (i: number, url: string): void => {
            if (!url.trim()) return;
            const normalized = url.startsWith('http') ? url : `https://${url}`;
            if (cellMap.get(i)?.state === 'live')
                window.panoptly.cell.loadUrl(i, normalized);
            setUrlValues((prev) => {
                const n = [...prev];
                n[i] = normalized;
                return n;
            });
        },
        [cells],
    );

    const handleApplyAll = (): void => {
        const rows = Array.from({length: totalSlots}, (_, i) => ({
            slotIndex: i,
            proxy: proxyValues[i]
                ? {
                      ...parseProxyLine(proxyValues[i]),
                      label: labelValues[i] || undefined,
                  }
                : null,
            url: urlValues[i] || navStates.get(i)?.url || '',
            status: cellMap.get(i)?.status ?? 'idle',
        }));

        // Count what's about to happen before dispatching
        const launching = rows.filter((r) => r.proxy?.valid).length;
        const navigating = rows.filter(
            (r) => !r.proxy?.valid && !!r.url,
        ).length;
        const skipping = rows.filter((r) => !r.proxy?.valid && !r.url).length;

        const id = toast.loading(
            launching > 0
                ? `Launching ${launching} cell${launching !== 1 ? 's' : ''}…`
                : `Navigating ${navigating} cell${navigating !== 1 ? 's' : ''}…`,
        );

        onApply(rows);

        // Brief delay so the loading state is visible, then resolve to summary
        setTimeout(() => {
            const parts: string[] = [];
            if (launching > 0) parts.push(`${launching} launched`);
            if (navigating > 0) parts.push(`${navigating} navigated`);
            if (skipping > 0) parts.push(`${skipping} skipped`);
            toast.success(parts.join(' · '), {id});
            setApplyLoading(false);
        }, 700);

        setApplyLoading(true);
    };

    const applyProxyImport = (): void => {
        const lines = importProxyText.split('\n');
        setProxyValues((prev) => {
            const n = [...prev];
            lines.forEach((l, i) => {
                if (i < totalSlots) n[i] = l.trim();
            });
            return n;
        });
    };

    const applyUrlImport = (): void => {
        const lines = importUrlText.split('\n');
        setUrlValues((prev) => {
            const n = [...prev];
            lines.forEach((l, i) => {
                if (i < totalSlots) n[i] = l.trim();
            });
            return n;
        });
    };

    const toggleSort = (col: SortCol): void => {
        if (sortCol === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        else {
            setSortCol(col);
            setSortDir('asc');
        }
    };

    // allRows — memoized. Rebuilds only when data changes, NOT on hover/sort/filter.
    // Previously rebuilt on every mouse-move (hoveredSlot → re-render → allRows rebuilt
    // for 30 slots including parseProxyLine × 30). This was the hottest path in the UI.
    const allRows = useMemo(
        () =>
            Array.from({length: totalSlots}, (_, i) => {
                const cell = cellMap.get(i);
                const live = cell?.state === 'live';
                // Use the authoritative status from grid state (main pushes it on
                // every change, including park/restore). The separate slotStatuses
                // map is fed only by CELL_STATUS_UPDATE, which the restore path
                // doesn't emit — so reading it here made live cells decay to "idle".
                const status = live ? (cell?.status ?? 'idle') : null;
                const currentUrl = live ? (navStates.get(i)?.url ?? '') : '';
                const rawProxy = proxyValues[i] || cell?.proxy?.raw || '';
                const hasProxy = rawProxy.trim().length > 0;
                const label = labelValues[i] ?? '';
                const parsedProxy = hasProxy ? parseProxyLine(rawProxy) : null;
                // #15 — the proxy field has been edited away from what's actually
                // launched, so any existing verification is now stale (don't show
                // "Verified · IP" for a value that was never launched/checked).
                const edited =
                    live &&
                    hasProxy &&
                    (proxyValues[i] ?? '') !== '' &&
                    (proxyValues[i] ?? '') !== (cell?.proxy?.raw ?? '');
                const verification =
                    live && hasProxy ? proxyVerified.get(i) : undefined;
                const displayUrl = urlValues[i] || currentUrl;
                const proxyStatusKey = !hasProxy
                    ? 'none'
                    : verification
                      ? verification.dead
                          ? 'unreachable'
                          : 'verified'
                      : live
                        ? 'checking'
                        : 'none';
                const geoKey =
                    verification && !verification.dead
                        ? verification.geo || '—'
                        : '—';
                const ipKey =
                    verification && !verification.dead
                        ? verification.ip || '—'
                        : '—';
                const proxyKey = parsedProxy?.valid
                    ? `${parsedProxy.host}:${parsedProxy.port}`
                    : rawProxy || 'none';
                const muted = cellMap.get(i)?.muted ?? false;
                const loadError = live ? cellMap.get(i)?.loadError : undefined;
                return {
                    i,
                    live,
                    muted,
                    status,
                    currentUrl,
                    rawProxy,
                    hasProxy,
                    label,
                    parsedProxy,
                    verification,
                    edited,
                    displayUrl,
                    proxyStatusKey,
                    geoKey,
                    ipKey,
                    proxyKey,
                    browserStatusKey: status ?? 'empty',
                    urlKey: displayUrl || 'none',
                    loadError,
                };
            }),
        // hoveredSlot is intentionally NOT in deps — hover should never rebuild rows
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            totalSlots,
            cellMap,
            navStates,
            proxyValues,
            labelValues,
            urlValues,
            proxyVerified,
        ],
    );

    // Keep a live ref so the stable export callback always reads the current allRows
    const allRowsRef = useRef(allRows);
    allRowsRef.current = allRows;

    // C4 — the Export Results modal (and the legacy export:trigger IPC) drive this
    // with a {columns, format, liveOnly} spec. Builds the rows, formats the chosen
    // columns, and saves to a file (clipboard was dropped — a full table is large).
    const handleTriggerExport = useCallback(
        async (spec: ResultsExportSpec): Promise<void> => {
            const rows = allRowsRef.current;
            const exportRows = buildExportRows(rows, spec.liveOnly);
            if (exportRows.length === 0) {
                toast.error('No data to export');
                return;
            }
            const content = formatResults(exportRows, spec);
            const filename = `panoptly-${new Date().toISOString().slice(0, 10)}.${spec.format}`;
            const savedPath = await window.panoptly.exportResults({
                content,
                filename,
                extension: spec.format,
            });
            if (savedPath)
                // P4 — confirm where it landed + offer to reveal it in the OS file manager.
                toast.success(`Exported ${exportRows.length} rows → ${filename}`, {
                    action: {
                        label: 'Show in folder',
                        onClick: () => void window.panoptly.revealPath(savedPath),
                    },
                });
        },
        [],
    );

    useEffect(() => {
        onRegisterExport?.(handleTriggerExport);
        return () => onRegisterExport?.(null);
    }, [handleTriggerExport, onRegisterExport]);

    // ── Automatic proxy re-verification ───────────────────────────────────────
    // Tracks the last time verify() was called per slot (from this polling loop).
    // Initialised/updated whenever a proxyVerified result arrives so we don't
    // double-fire immediately after a cell launches and runs its own verification.
    const lastVerifyTimeRef = useRef<Map<number, number>>(new Map());

    // Stamp the clock whenever any proxyVerified result comes in
    useEffect(() => {
        const now = Date.now();
        for (const [slot] of proxyVerified) {
            if (!lastVerifyTimeRef.current.has(slot)) {
                lastVerifyTimeRef.current.set(slot, now);
            }
        }
    }, [proxyVerified]);

    // Poll every 15 s; re-verify dead proxies every 30 s, healthy every 3 min
    const POLL_MS         = 15_000;
    const RETRY_DEAD_MS   = 30_000;
    const RECHECK_OK_MS   = 3 * 60_000;

    useEffect(() => {
        const tick = (): void => {
            const now = Date.now();
            for (const row of allRowsRef.current) {
                if (!row.live || !row.rawProxy.trim()) continue;
                if (row.proxyStatusKey === 'checking') continue;

                const elapsed = now - (lastVerifyTimeRef.current.get(row.i) ?? 0);
                const isDead  = row.proxyStatusKey === 'unreachable';
                const isOk    = row.proxyStatusKey === 'verified';

                if ((isDead && elapsed >= RETRY_DEAD_MS) || (isOk && elapsed >= RECHECK_OK_MS)) {
                    window.panoptly.cell.verify(row.i);
                    lastVerifyTimeRef.current.set(row.i, now);
                }
            }
        };
        const id = setInterval(tick, POLL_MS);
        return () => clearInterval(id);
    }, []); // stable — reads from allRowsRef

    // Debounce re-verify when proxy text changes while cell is live
    const debounceVerifyRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

    const scheduleVerify = useCallback((slotIndex: number): void => {
        const existing = debounceVerifyRef.current.get(slotIndex);
        if (existing) clearTimeout(existing);
        const id = setTimeout(() => {
            debounceVerifyRef.current.delete(slotIndex);
            const row = allRowsRef.current.find((r) => r.i === slotIndex);
            if (row?.live && row.rawProxy.trim()) {
                window.panoptly.cell.verify(slotIndex);
                lastVerifyTimeRef.current.set(slotIndex, Date.now());
            }
        }, 1500);
        debounceVerifyRef.current.set(slotIndex, id);
    }, []);

    const uniqueProxyStatuses = useMemo(
        () => [...new Set(allRows.map((r) => r.proxyStatusKey))],
        [allRows],
    );
    const uniqueBrowserStatuses = useMemo(
        () => [...new Set(allRows.map((r) => r.browserStatusKey))],
        [allRows],
    );
    const uniqueUrls = useMemo(
        () => [
            ...new Set(
                allRows.map((r) => r.urlKey).filter((u) => u !== 'none'),
            ),
        ],
        [allRows],
    );
    const uniqueGeos = useMemo(
        () => [
            ...new Set(allRows.map((r) => r.geoKey).filter((g) => g !== '—')),
        ],
        [allRows],
    );
    const uniqueIps = useMemo(
        () => [
            ...new Set(allRows.map((r) => r.ipKey).filter((ip) => ip !== '—')),
        ],
        [allRows],
    );
    const uniqueProxies = useMemo(
        () => [
            ...new Set(allRows.map((r) => r.proxyKey).filter((p) => p !== 'none')),
        ],
        [allRows],
    );

    // tableRows — derived from allRows + filter/sort state
    const tableRows = useMemo(() => {
        const filtered = allRows.filter(
            (r) =>
                (filterProxyStatus.length === 0 ||
                    filterProxyStatus.includes(r.proxyStatusKey)) &&
                (filterBrowserStatus.length === 0 ||
                    filterBrowserStatus.includes(r.browserStatusKey)) &&
                (filterUrl.length === 0 || filterUrl.includes(r.urlKey)) &&
                (filterProxy.length === 0 || filterProxy.includes(r.proxyKey)) &&
                (filterIp.length === 0 || filterIp.includes(r.ipKey)) &&
                (filterGeo.length === 0 || filterGeo.includes(r.geoKey)),
        );
        return [...filtered].sort((a, b) => {
            let cmp = 0;
            if (sortCol === '#') cmp = a.i - b.i;
            else if (sortCol === 'proxyStatus')
                cmp = a.proxyStatusKey.localeCompare(b.proxyStatusKey);
            else if (sortCol === 'browserStatus')
                cmp = a.browserStatusKey.localeCompare(b.browserStatusKey);
            else if (sortCol === 'url') cmp = a.urlKey.localeCompare(b.urlKey);
            return sortDir === 'asc' ? cmp : -cmp;
        });
    }, [
        allRows,
        filterProxyStatus,
        filterBrowserStatus,
        filterUrl,
        filterProxy,
        filterIp,
        filterGeo,
        sortCol,
        sortDir,
    ]);

    const validCount = proxyValues.filter(
        (l) => l && parseProxyLine(l).valid,
    ).length;
    const liveCellCount = allRows.filter((r) => r.live).length;
    const invalidCount = proxyValues.filter(
        (l) => l && !parseProxyLine(l).valid,
    ).length;
    // N6 — when a filter hides cells, batch actions act on the SHOWN (filtered)
    // live cells only; with no filter they hit every live cell via the efficient
    // all-cells IPC. `scoped*` drives both the handlers and the toolbar labels.
    const anyFilterActive =
        filterProxyStatus.length > 0 || filterBrowserStatus.length > 0 || filterUrl.length > 0 ||
        filterProxy.length > 0 || filterIp.length > 0 || filterGeo.length > 0;
    const scopedRows = (anyFilterActive ? tableRows : allRows).filter((r) => r.live);
    const scopedSlots = scopedRows.map((r) => r.i);
    const scopedLiveCount = scopedRows.length;
    const anyMuted = scopedRows.some((r) => r.muted);
    scopedSlotsRef.current = scopedSlots;
    anyFilterActiveRef.current = anyFilterActive;

    const handleMuteAllToggle = (): void => {
        if (scopedLiveCount === 0) return;
        const mute = !anyMuted;
        if (anyFilterActive) {
            scopedSlots.forEach((s) => window.panoptly.cell.setMuted(s, mute));
        } else if (mute) {
            window.panoptly.muteAll();
        } else {
            window.panoptly.unmuteAll();
        }
        toast(`${mute ? 'Muted' : 'Unmuted'} ${scopedLiveCount} cell${scopedLiveCount !== 1 ? 's' : ''}`);
    };

    const handleVerifyAll = (): void => {
        if (scopedLiveCount === 0) {
            toast.error('No live cells to verify');
            return;
        }
        if (anyFilterActive) scopedSlots.forEach((s) => window.panoptly.cell.verify(s));
        else window.panoptly.verifyAll();
        toast.loading(`Verifying ${scopedLiveCount} prox${scopedLiveCount !== 1 ? 'ies' : 'y'}...`, {
            duration: 14000,
            description: 'Results will update in the table as they arrive',
        });
    };

    const handleReloadAll = (mode: ReloadMode, label: string): void => {
        if (scopedLiveCount === 0) {
            toast.error('No live cells to reload');
            return;
        }
        if (anyFilterActive) scopedSlots.forEach((s) => window.panoptly.cell.reload(s, mode));
        else window.panoptly.reloadAll(mode);
        toast(
            `Reloading ${scopedLiveCount} cell${scopedLiveCount !== 1 ? 's' : ''} - ${label.toLowerCase()}`,
        );
    };

    const handleRelaunchAll = (reuseSession: boolean): void => {
        if (scopedRows.length === 0) {
            toast.error('No live cells to relaunch');
            return;
        }
        window.panoptly.launchBatch({
            items: scopedRows.map((r) => ({
                slotIndex: r.i,
                proxyLine: r.rawProxy,
                url: r.currentUrl || 'about:blank',
                reuseSession,
            })),
            concurrency: launchConcurrency,
            delayMs: launchDelayMs,
        });
        toast(
            `Relaunching ${scopedRows.length} cell${scopedRows.length !== 1 ? 's' : ''}…`,
        );
    };

    // M13: relaunch only the cells whose proxy is currently unreachable.
    const deadRows = allRows.filter(
        (r) => r.live && r.proxyStatusKey === 'unreachable',
    );
    const handleRelaunchDead = (): void => {
        if (deadRows.length === 0) {
            toast('No cells with failed proxies to relaunch');
            return;
        }
        window.panoptly.launchBatch({
            items: deadRows.map((r) => ({
                slotIndex: r.i,
                proxyLine: r.rawProxy,
                url: r.currentUrl || 'about:blank',
                reuseSession: false,
            })),
            concurrency: launchConcurrency,
            delayMs: launchDelayMs,
        });
        toast(
            `Relaunching ${deadRows.length} dead cell${deadRows.length !== 1 ? 's' : ''}…`,
        );
    };

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                overflow: 'hidden',
                backgroundColor: tokens.colorNeutralBackground1,
                borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
            }}
        >
                {/* ── Config toolbar (Fluent) ───────────────────────────── */}
                <ConfigToolbar
                    toolbarRef={toolbarRef}
                    compact={compactBatchActions}
                    tableColumns={tableColumns}
                    onTableColumnsChange={onTableColumnsChange}
                    overlayColumns={overlayColumns}
                    importProxyText={importProxyText}
                    onImportProxyText={setImportProxyText}
                    applyProxyImport={applyProxyImport}
                    overlayProxy={overlayProxy}
                    importUrlText={importUrlText}
                    onImportUrlText={setImportUrlText}
                    applyUrlImport={applyUrlImport}
                    overlayUrl={overlayUrl}
                    filterProxy={{values: filterProxy, options: uniqueProxies, onChange: setFilterProxy, onOpenChange: overlayFilterProxyEndpoint}}
                    filterIp={{values: filterIp, options: uniqueIps, onChange: setFilterIp, onOpenChange: overlayFilterIp}}
                    filterGeo={{values: filterGeo, options: uniqueGeos, onChange: setFilterGeo, onOpenChange: overlayFilterGeo}}
                    filterProxyStatus={{values: filterProxyStatus, options: uniqueProxyStatuses, onChange: setFilterProxyStatus, onOpenChange: overlayFilterProxy}}
                    filterUrl={{values: filterUrl, options: uniqueUrls, onChange: setFilterUrl, onOpenChange: overlayFilterUrl}}
                    filterBrowserStatus={{values: filterBrowserStatus, options: uniqueBrowserStatuses, onChange: setFilterBrowserStatus, onOpenChange: overlayFilterBrowser}}
                    clearAllFilters={() => {
                        setFilterProxyStatus([]);
                        setFilterBrowserStatus([]);
                        setFilterUrl([]);
                        setFilterProxy([]);
                        setFilterIp([]);
                        setFilterGeo([]);
                    }}
                    anyFilterActive={anyFilterActive}
                    shownCount={tableRows.length}
                    scopedLiveCount={scopedLiveCount}
                    totalSlots={totalSlots}
                    validCount={validCount}
                    invalidCount={invalidCount}
                    liveCellCount={liveCellCount}
                    anyMuted={anyMuted}
                    onMuteAllToggle={handleMuteAllToggle}
                    onVerifyAll={handleVerifyAll}
                    onReloadAll={handleReloadAll}
                    onRelaunchAll={handleRelaunchAll}
                    onRelaunchDead={handleRelaunchDead}
                    deadCount={deadRows.length}
                    onCloseAll={handleCloseAll}
                    closeAllConfirm={closeAllConfirm}
                    setCloseAllConfirm={setCloseAllConfirm}
                    overlayReloadAll={overlayReloadAll}
                    onApplyAll={handleApplyAll}
                    applyLoading={applyLoading}
                />

                {/* ── Proxy table (Fluent) ──────────────────────────────── */}
                <ProxyTable
                    rows={tableRows}
                    totalSlots={totalSlots}
                    sortCol={sortCol}
                    sortDir={sortDir}
                    onSort={toggleSort}
                    hoveredSlot={hoveredSlot}
                    onHoverSlot={onHoverSlot}
                    showProxyLabels={showProxyLabels}
                    setLabelValues={setLabelValues}
                    setProxyValues={setProxyValues}
                    setUrlValues={setUrlValues}
                    scheduleVerify={scheduleVerify}
                    commitProxy={commitProxy}
                    commitUrl={commitUrl}
                    urlEditing={urlEditing}
                    setUrlEditing={setUrlEditing}
                    onCloseCell={onCloseCell}
                    soloedSlot={soloedSlot}
                    cellStats={cellStats}
                    tableColumns={tableColumns}
                    onTableColumnsChange={onTableColumnsChange}
                    onClearFilters={() => {
                        setFilterProxyStatus([]);
                        setFilterBrowserStatus([]);
                        setFilterUrl([]);
                        setFilterProxy([]);
                        setFilterIp([]);
                        setFilterGeo([]);
                    }}
                />
            </div>
    );
}
