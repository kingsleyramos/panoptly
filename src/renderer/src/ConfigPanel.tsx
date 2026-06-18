import React, {
    useState,
    useEffect,
    useLayoutEffect,
    useRef,
    useCallback,
    useMemo,
} from 'react';
import {toast} from 'sonner';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    RotateCcw,
    X,
    Plus,
    ShieldCheck,
    AlertTriangle,
    Volume2,
    VolumeX,
    MoreHorizontal,
} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Label} from '@/components/ui/label';
import {Badge} from '@/components/ui/badge';
import {Separator} from '@/components/ui/separator';
import {ScrollArea} from '@/components/ui/scroll-area';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {cn} from '@/lib/utils';
import {parseProxyLine} from '../../shared/proxyParser';
import {useCellOverlay} from './hooks/useCellOverlay';
import {STATUS_COLOR} from './lib/cellStatus';
import {buildExportRows, toCSV, toTSV, toJSON} from './lib/exportData';

export type ExportFormat =
    | 'csv-all'
    | 'csv-live'
    | 'tsv-all'
    | 'json-all'
    | 'copy-ips'
    | 'copy-tsv';
import {
    getProxyErrorLabel,
    getProxyErrorMessage,
} from './lib/proxyErrorMessages';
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
    onRegisterExport?: (fn: ((format: ExportFormat) => void) | null) => void;
}

type SortCol = '#' | 'proxyStatus' | 'browserStatus' | 'url';
type SortDir = 'asc' | 'desc';

const TOOLBAR_TRIGGER_CLASS =
    'h-7 rounded-md border-border/60 bg-background/70 px-3 text-[12px] font-medium text-foreground shadow-none hover:border-border hover:bg-accent/80';
const TOOLBAR_CHEVRON_CLASS = 'h-3.5 w-3.5 opacity-60';

// ── Numbered textarea ──────────────────────────────────────────────────────

function NumberedTextarea({
    value,
    onChange,
    placeholder,
    minLines = 6,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    minLines?: number;
}): JSX.Element {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const numbersRef = useRef<HTMLDivElement>(null);
    const lines = value.split('\n');
    const lineCount = Math.max(lines.length, minLines);

    const syncScroll = (): void => {
        if (textareaRef.current && numbersRef.current)
            numbersRef.current.scrollTop = textareaRef.current.scrollTop;
    };

    return (
        <div className='flex flex-1 overflow-hidden rounded-md border border-border text-[11px] font-mono'>
            <div
                ref={numbersRef}
                className='shrink-0 select-none overflow-hidden bg-muted/40 px-2 pt-2 text-right text-muted-foreground/50'
                style={{lineHeight: '18px', minWidth: 28}}
            >
                {Array.from({length: lineCount}, (_, i) => (
                    <div key={i}>{i}</div>
                ))}
            </div>
            <Textarea
                ref={textareaRef as React.RefObject<HTMLTextAreaElement>}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onScroll={syncScroll}
                placeholder={placeholder}
                className='flex-1 resize-none rounded-none border-0 border-l border-border bg-input/40 text-[11px] font-mono focus-visible:ring-0 overflow-x-auto'
                wrap='off' /* prevent line-wrapping — each line is one entry */
                style={{lineHeight: '18px'}}
            />
        </div>
    );
}

// ── Status badge ───────────────────────────────────────────────────────────

const STATUS_CLASS: Record<string, string> = {
    live: 'bg-[hsl(var(--success))]/20 text-[hsl(var(--success))] border-[hsl(var(--success))]/30',
    loading:
        'bg-[hsl(var(--warning))]/20 text-[hsl(var(--warning))] border-[hsl(var(--warning))]/30',
    error: 'bg-destructive/20 text-destructive border-destructive/30',
    dead: 'bg-destructive/20 text-destructive border-destructive/30',
    idle: 'bg-muted text-muted-foreground border-border',
    empty: 'bg-muted/40 text-muted-foreground/50 border-border/50',
};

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
    const [filterGeo, setFilterGeo] = useState<string[]>([]);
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

    // Keep import textareas in sync with table values so they always reflect current state.
    // The onOpen callback already loads values on popover open, but this covers cases
    // like session load where values change while the popover isn't open.
    useEffect(() => {
        setImportProxyText(proxyValues.join('\n'));
    }, [proxyValues]);
    useEffect(() => {
        setImportUrlText(urlValues.join('\n'));
    }, [urlValues]);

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

    useEffect(() => {
        setProxyValues((prev) => {
            const next = [...prev];
            let changed = false;
            while (next.length < totalSlots) next.push('');
            cells.forEach((c) => {
                if (c.state !== 'live' || !c.proxy?.raw) return;
                if (next[c.slotIndex] === '') {
                    next[c.slotIndex] = c.proxy.raw;
                    changed = true;
                }
            });
            const sliced = next.slice(0, totalSlots);
            return changed || sliced.length !== prev.length ? sliced : prev;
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

    const handleCloseAll = (): void => {
        if (!closeAllConfirm) {
            setCloseAllConfirm(true);
            return;
        }
        const count = allRows.filter((r) => r.live).length;
        setCloseAllConfirm(false);
        window.panoptly.closeAll();
        toast.warning(`Closed ${count} cell${count !== 1 ? 's' : ''}`);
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
    const overlayFilterGeo = useCellOverlay();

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
                const muted = cellMap.get(i)?.muted ?? false;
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
                    displayUrl,
                    proxyStatusKey,
                    geoKey,
                    browserStatusKey: status ?? 'empty',
                    urlKey: displayUrl || 'none',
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

    const handleTriggerExport = useCallback(
        async (format: ExportFormat): Promise<void> => {
            const rows = allRowsRef.current;
            if (format === 'copy-ips') {
                const exportRows = buildExportRows(rows, true);
                const ips = exportRows
                    .filter((r) => r.ip)
                    .map((r) => `${r.ip}\t${r.geo}\t${r.label || r.proxy}`);
                if (ips.length === 0) {
                    toast.error('No verified IPs to copy');
                    return;
                }
                navigator.clipboard.writeText(ips.join('\n')).catch(() => {});
                toast.success(
                    `Copied ${ips.length} IP${ips.length !== 1 ? 's' : ''} to clipboard`,
                );
                return;
            }
            if (format === 'copy-tsv') {
                const exportRows = buildExportRows(rows);
                navigator.clipboard
                    .writeText(toTSV(exportRows))
                    .catch(() => {});
                toast.success(`Copied ${exportRows.length} rows as TSV`);
                return;
            }
            const liveOnly = format === 'csv-live';
            const ext = format.startsWith('json')
                ? 'json'
                : format.startsWith('tsv')
                  ? 'tsv'
                  : 'csv';
            const exportRows = buildExportRows(rows, liveOnly);
            if (exportRows.length === 0) {
                toast.error('No data to export');
                return;
            }
            const content =
                ext === 'json'
                    ? toJSON(exportRows)
                    : ext === 'tsv'
                      ? toTSV(exportRows)
                      : toCSV(exportRows);
            const filename = `panoptly-${new Date().toISOString().slice(0, 10)}.${ext}`;
            const saved = await window.panoptly.exportResults({
                content,
                filename,
                extension: ext as 'csv' | 'tsv' | 'json',
            });
            if (saved)
                toast.success(
                    `Exported ${exportRows.length} rows → ${filename}`,
                );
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

    // tableRows — derived from allRows + filter/sort state
    const tableRows = useMemo(() => {
        const filtered = allRows.filter(
            (r) =>
                (filterProxyStatus.length === 0 ||
                    filterProxyStatus.includes(r.proxyStatusKey)) &&
                (filterBrowserStatus.length === 0 ||
                    filterBrowserStatus.includes(r.browserStatusKey)) &&
                (filterUrl.length === 0 || filterUrl.includes(r.urlKey)) &&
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
    const anyMuted = allRows.some((r) => r.live && r.muted);

    const handleMuteAllToggle = (): void => {
        if (anyMuted) {
            window.panoptly.unmuteAll();
            toast('All cells unmuted');
        } else {
            window.panoptly.muteAll();
            toast('All cells muted');
        }
    };

    const handleVerifyAll = (): void => {
        const n = allRows.filter((r) => r.live).length;
        if (n === 0) {
            toast.error('No live cells to verify');
            return;
        }
        window.panoptly.verifyAll();
        toast.loading(`Verifying ${n} prox${n !== 1 ? 'ies' : 'y'}...`, {
            duration: 14000,
            description: 'Results will update in the table as they arrive',
        });
    };

    const handleReloadAll = (mode: ReloadMode, label: string): void => {
        const n = allRows.filter((r) => r.live).length;
        if (n === 0) {
            toast.error('No live cells to reload');
            return;
        }
        window.panoptly.reloadAll(mode);
        toast(
            `Reloading ${n} cell${n !== 1 ? 's' : ''} - ${label.toLowerCase()}`,
        );
    };

    const handleRelaunchAll = (reuseSession: boolean): void => {
        const liveRows = allRows.filter((r) => r.live);
        if (liveRows.length === 0) {
            toast.error('No live cells to relaunch');
            return;
        }
        window.panoptly.launchBatch({
            items: liveRows.map((r) => ({
                slotIndex: r.i,
                proxyLine: r.rawProxy,
                url: r.currentUrl || 'about:blank',
                reuseSession,
            })),
            concurrency: 5,
            delayMs: 300,
        });
        toast(
            `Relaunching ${liveRows.length} cell${liveRows.length !== 1 ? 's' : ''}…`,
        );
    };

    return (
        <TooltipProvider delayDuration={700}>
            <div className='flex h-full flex-col bg-card border-b border-border/70 overflow-hidden'>
                {/* ── Single combined toolbar + filter row ─────────────── */}
                <div
                    ref={toolbarRef}
                    className='config-panel-toolbar flex items-center gap-2 px-3.5 py-2 shrink-0 border-b border-border/60'
                    style={{
                        backdropFilter: 'blur(12px)',
                        background: 'hsl(0 0% 11% / 0.92)',
                    }}
                >
                    {/* Import Proxies */}
                    <Popover onOpenChange={overlayProxy}>
                        <PopoverTrigger asChild>
                            <Button
                                variant='outline'
                                size='xs'
                                className={TOOLBAR_TRIGGER_CLASS}
                            >
                                Proxies{' '}
                                <ChevronDown
                                    className={TOOLBAR_CHEVRON_CLASS}
                                />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className='w-[600px] p-3' align='start'>
                            <div className='space-y-2'>
                                <Label className='text-[13px] font-semibold'>
                                    Import Proxies
                                </Label>
                                <p className='text-[12px] text-muted-foreground'>
                                    One per line. Line 0 → slot 0, etc.
                                </p>
                                <div className='h-44 flex'>
                                    <NumberedTextarea
                                        value={importProxyText}
                                        onChange={setImportProxyText}
                                        placeholder={
                                            'user:pass@host:port\nhost:port:user:pass'
                                        }
                                        minLines={8}
                                    />
                                </div>
                                <Button
                                    size='xs'
                                    className='w-full'
                                    onClick={applyProxyImport}
                                >
                                    Apply to Table
                                </Button>
                            </div>
                        </PopoverContent>
                    </Popover>

                    {/* Import URLs */}
                    <Popover onOpenChange={overlayUrl}>
                        <PopoverTrigger asChild>
                            <Button
                                variant='outline'
                                size='xs'
                                className={TOOLBAR_TRIGGER_CLASS}
                            >
                                URLs{' '}
                                <ChevronDown
                                    className={TOOLBAR_CHEVRON_CLASS}
                                />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className='w-[600px] p-3' align='start'>
                            <div className='space-y-2'>
                                <Label className='text-[13px] font-semibold'>
                                    Import URLs
                                </Label>
                                <p className='text-[12px] text-muted-foreground'>
                                    One per line. Line 0 → slot 0, etc.
                                </p>
                                <div className='h-44 flex'>
                                    <NumberedTextarea
                                        value={importUrlText}
                                        onChange={setImportUrlText}
                                        placeholder={
                                            'https://example.com\nhttps://other.com'
                                        }
                                        minLines={8}
                                    />
                                </div>
                                <Button
                                    size='xs'
                                    className='w-full'
                                    onClick={applyUrlImport}
                                >
                                    Apply to Table
                                </Button>
                            </div>
                        </PopoverContent>
                    </Popover>

                    <Separator orientation='vertical' className='h-5 mx-0.5' />

                    {/* Filters */}
                    <span className='text-[13px] text-muted-foreground shrink-0'>
                        Filter:
                    </span>
                    <MultiFilterDropdown
                        values={filterGeo}
                        options={uniqueGeos}
                        onChange={setFilterGeo}
                        placeholder='IP/GEO'
                        maxLen={24}
                        onOpenChange={overlayFilterGeo}
                    />
                    <MultiFilterDropdown
                        values={filterProxyStatus}
                        options={uniqueProxyStatuses}
                        onChange={setFilterProxyStatus}
                        placeholder='Proxy Status'
                        onOpenChange={overlayFilterProxy}
                    />
                    <MultiFilterDropdown
                        values={filterUrl}
                        options={uniqueUrls}
                        onChange={setFilterUrl}
                        placeholder='URL'
                        maxLen={28}
                        onOpenChange={overlayFilterUrl}
                    />
                    <MultiFilterDropdown
                        values={filterBrowserStatus}
                        options={uniqueBrowserStatuses}
                        onChange={setFilterBrowserStatus}
                        placeholder='Browser'
                        onOpenChange={overlayFilterBrowser}
                    />
                    {(filterProxyStatus.length > 0 ||
                        filterBrowserStatus.length > 0 ||
                        filterUrl.length > 0 ||
                        filterGeo.length > 0) && (
                        <button
                            onClick={() => {
                                setFilterProxyStatus([]);
                                setFilterBrowserStatus([]);
                                setFilterUrl([]);
                                setFilterGeo([]);
                            }}
                            className='text-muted-foreground/60 hover:text-foreground underline text-[11px] shrink-0'
                        >
                            clear
                        </button>
                    )}

                    <div className='flex-1' />

                    {/* Row count */}
                    {/* Only show filter count when a filter is active so it's clear what changed */}
                    {tableRows.length < totalSlots && (
                        <span className='text-[11px] text-amber-400/70 tabular-nums shrink-0'>
                            {tableRows.length} of {totalSlots} slots
                        </span>
                    )}

                    {/* Proxy count */}
                    {validCount > 0 && (
                        <span className='text-[11px] shrink-0'>
                            <span className='text-[hsl(var(--success))]'>
                                {validCount}✓
                            </span>
                            {invalidCount > 0 && (
                                <span className='text-destructive'>
                                    {' '}
                                    {invalidCount}✗
                                </span>
                            )}
                        </span>
                    )}

                    {/* IP Echo URL moved to Edit > Settings in the native menu bar */}

                    <Separator orientation='vertical' className='h-5 mx-0.5' />

                    {/* Mute All / Unmute All — toggle based on current state */}
                    {compactBatchActions && (
                        <DropdownMenu onOpenChange={overlayReloadAll}>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    size='xs'
                                    variant='outline'
                                    className={cn(
                                        'config-batch-actions-menu shrink-0',
                                        TOOLBAR_TRIGGER_CLASS,
                                    )}
                                    disabled={liveCellCount === 0}
                                    title={
                                        liveCellCount === 0
                                            ? 'No live cells'
                                            : 'Cell actions'
                                    }
                                >
                                    <MoreHorizontal className='h-3.5 w-3.5' />{' '}
                                    Actions
                                    <ChevronDown
                                        className={TOOLBAR_CHEVRON_CLASS}
                                    />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align='end'
                                className='w-56 text-xs'
                            >
                                <DropdownMenuItem onClick={handleMuteAllToggle}>
                                    {anyMuted ? (
                                        <Volume2 className='h-3.5 w-3.5' />
                                    ) : (
                                        <VolumeX className='h-3.5 w-3.5' />
                                    )}
                                    {anyMuted ? 'Unmute All' : 'Mute All'}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={handleVerifyAll}>
                                    <ShieldCheck className='h-3.5 w-3.5' />{' '}
                                    Verify All
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {(
                                    [
                                        ['normal', 'Reload'],
                                        ['hard', 'Hard reload (ignore cache)'],
                                        [
                                            'hard-clear-cookies',
                                            'Hard reload + clear cookies',
                                        ],
                                        ['clear-all', 'Clear all & reload'],
                                    ] as const
                                ).map(([mode, label]) => (
                                    <DropdownMenuItem
                                        key={mode}
                                        onClick={() =>
                                            handleReloadAll(mode, label)
                                        }
                                    >
                                        <RotateCcw className='h-3.5 w-3.5' />
                                        {label}
                                    </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleRelaunchAll(false)}>
                                    <RotateCcw className='h-3.5 w-3.5' />
                                    Relaunch All — fresh session
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleRelaunchAll(true)}>
                                    <RotateCcw className='h-3.5 w-3.5' />
                                    Relaunch All — reuse session
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    className={cn(
                                        closeAllConfirm &&
                                            'text-destructive focus:text-destructive',
                                    )}
                                    onClick={handleCloseAll}
                                >
                                    {closeAllConfirm ? (
                                        <AlertTriangle className='h-3.5 w-3.5' />
                                    ) : (
                                        <X className='h-3.5 w-3.5' />
                                    )}
                                    {closeAllConfirm
                                        ? 'Confirm Close'
                                        : 'Close All'}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    {!compactBatchActions &&
                        (() => {
                            const anyMuted = allRows.some(
                                (r) => r.live && r.muted,
                            );
                            return (
                                <Button
                                    size='xs'
                                    variant='outline'
                                    className={cn(
                                        'config-batch-action-control shrink-0',
                                        TOOLBAR_TRIGGER_CLASS,
                                    )}
                                    disabled={liveCellCount === 0}
                                    title={
                                        liveCellCount === 0
                                            ? 'No live cells'
                                            : anyMuted
                                              ? 'Unmute all cells'
                                              : 'Mute all cells'
                                    }
                                    onClick={() => {
                                        if (anyMuted) {
                                            window.panoptly.unmuteAll();
                                            toast('All cells unmuted');
                                        } else {
                                            window.panoptly.muteAll();
                                            toast('All cells muted');
                                        }
                                    }}
                                >
                                    {anyMuted ? (
                                        <>
                                            <Volume2 className='h-3.5 w-3.5' />{' '}
                                            Unmute All
                                        </>
                                    ) : (
                                        <>
                                            <VolumeX className='h-3.5 w-3.5' />{' '}
                                            Mute All
                                        </>
                                    )}
                                </Button>
                            );
                        })()}

                    {/* Verify All */}
                    {!compactBatchActions && (
                        <Button
                            size='xs'
                            variant='outline'
                            className={cn(
                                'config-batch-action-control shrink-0',
                                TOOLBAR_TRIGGER_CLASS,
                            )}
                            disabled={liveCellCount === 0}
                            title={
                                liveCellCount === 0
                                    ? 'No live cells to verify'
                                    : 'Re-verify proxy exit IP for every live cell'
                            }
                            onClick={() => {
                                const n = allRows.filter((r) => r.live).length;
                                if (n === 0) {
                                    toast.error('No live cells to verify');
                                    return;
                                }
                                window.panoptly.verifyAll();
                                toast.loading(
                                    `Verifying ${n} prox${n !== 1 ? 'ies' : 'y'}…`,
                                    {
                                        duration: 14000, // IP echo timeout is 12s, give a little extra
                                        description:
                                            'Results will update in the table as they arrive',
                                    },
                                );
                            }}
                        >
                            <ShieldCheck className='h-3.5 w-3.5' /> Verify All
                        </Button>
                    )}

                    {/* Reload All */}
                    {!compactBatchActions && (
                        <DropdownMenu onOpenChange={overlayReloadAll}>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    size='xs'
                                    variant='outline'
                                    className={cn(
                                        'config-batch-action-control shrink-0',
                                        TOOLBAR_TRIGGER_CLASS,
                                    )}
                                    disabled={liveCellCount === 0}
                                    title={
                                        liveCellCount === 0
                                            ? 'No live cells to reload'
                                            : 'Reload all live cells'
                                    }
                                >
                                    <RotateCcw className='h-3.5 w-3.5' /> Reload
                                    / Relaunch{' '}
                                    <ChevronDown
                                        className={TOOLBAR_CHEVRON_CLASS}
                                    />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align='end'
                                className='w-56 text-xs'
                            >
                                {(
                                    [
                                        ['normal', 'Reload'],
                                        ['hard', 'Hard reload (ignore cache)'],
                                        [
                                            'hard-clear-cookies',
                                            'Hard reload + clear cookies',
                                        ],
                                        ['clear-all', 'Clear all & reload'],
                                    ] as const
                                ).map(([mode, label]) => (
                                    <DropdownMenuItem
                                        key={mode}
                                        onClick={() => handleReloadAll(mode, label)}
                                    >
                                        {label}
                                    </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleRelaunchAll(false)}>
                                    Relaunch All — fresh session
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleRelaunchAll(true)}>
                                    Relaunch All — reuse session
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    {/* Close All — two-click confirmation, disabled when nothing is running */}
                    {!compactBatchActions && (
                        <Button
                            size='xs'
                            variant={
                                closeAllConfirm ? 'destructive' : 'outline'
                            }
                            className={cn(
                                'config-batch-action-control shrink-0',
                                TOOLBAR_TRIGGER_CLASS,
                            )}
                            disabled={liveCellCount === 0}
                            title={
                                liveCellCount === 0
                                    ? 'No live cells to close'
                                    : closeAllConfirm
                                      ? 'Click again to confirm — closes ALL cells'
                                      : 'Close all live cells'
                            }
                            onClick={handleCloseAll}
                            onBlur={() => setCloseAllConfirm(false)}
                        >
                            {closeAllConfirm ? (
                                <>
                                    <AlertTriangle className='h-3.5 w-3.5' />{' '}
                                    Confirm Close
                                </>
                            ) : (
                                <>
                                    <X className='h-3.5 w-3.5' /> Close All
                                </>
                            )}
                        </Button>
                    )}

                    <Separator orientation='vertical' className='h-4 mx-0.5' />

                    <Button
                        size='xs'
                        onClick={handleApplyAll}
                        disabled={applyLoading}
                        className='shrink-0 min-w-[110px]'
                    >
                        {applyLoading ? (
                            <>
                                <span className='inline-block h-3 w-3 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin mr-1' />
                                Applying…
                            </>
                        ) : (
                            'Launch / Navigate All'
                        )}
                    </Button>
                </div>

                {/* ── Table ─────────────────────────────────────────────── */}
                {/* Zero-state: nothing in the table yet — guide the user */}
                {totalSlots === 0 && (
                    <div className='flex-1 flex items-center justify-center text-[11px] text-muted-foreground/40'>
                        Set Rows and Cols in the toolbar to define your grid.
                    </div>
                )}
                <ScrollArea className='flex-1'>
                    {/*
            table-fixed: column widths driven by <th> widths.
            Fixed cols get explicit w-[Npx]; Proxy and URL get no width
            so they share all remaining space (approx 40/60 split via colgroup).
          */}
                    <Table className='table-fixed w-full'>
                        <colgroup>
                            <col className='w-9' /> {/* # */}
                            <col className='w-[22%]' /> {/* Proxy — flexible */}
                            <col className='w-44' /> {/* IP / Geo */}
                            <col className='w-28' /> {/* Proxy Status */}
                            <col className='w-[28%]' /> {/* URL — flexible */}
                            <col className='w-20' /> {/* Browser */}
                            <col className='w-32' /> {/* Actions */}
                        </colgroup>
                        <TableHeader className='sticky top-0 bg-card z-10 font-semibold tracking-wide uppercase text-[11px] text-muted-foreground'>
                            <TableRow className='text-[13px] h-8 hover:bg-transparent'>
                                <SortableTh
                                    col='#'
                                    sortCol={sortCol}
                                    sortDir={sortDir}
                                    onSort={toggleSort}
                                >
                                    #
                                </SortableTh>
                                <TableHead className='py-0 text-[13px] h-8'>
                                    Proxy
                                </TableHead>
                                <TableHead className='py-0 text-[13px] h-8'>
                                    IP / Geo
                                </TableHead>
                                <SortableTh
                                    col='proxyStatus'
                                    sortCol={sortCol}
                                    sortDir={sortDir}
                                    onSort={toggleSort}
                                >
                                    Proxy Status
                                </SortableTh>
                                <SortableTh
                                    col='url'
                                    sortCol={sortCol}
                                    sortDir={sortDir}
                                    onSort={toggleSort}
                                >
                                    URL
                                </SortableTh>
                                <SortableTh
                                    col='browserStatus'
                                    sortCol={sortCol}
                                    sortDir={sortDir}
                                    onSort={toggleSort}
                                >
                                    Browser
                                </SortableTh>
                                <TableHead className='py-0 text-[13px] h-8'>
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {tableRows.map(
                                ({
                                    i,
                                    live,
                                    muted,
                                    status,
                                    rawProxy,
                                    hasProxy,
                                    label,
                                    parsedProxy,
                                    verification,
                                    displayUrl,
                                    proxyStatusKey,
                                    browserStatusKey,
                                }) => {
                                    const proxyValid =
                                        parsedProxy?.valid ?? false;
                                    const proxyDisplay = parsedProxy
                                        ? proxyValid
                                            ? `${parsedProxy.host}:${parsedProxy.port}`
                                            : parsedProxy.raw
                                        : '';

                                    const v = verification;
                                    const geoDisplay =
                                        v && !v.dead
                                            ? [v.ip, v.geo]
                                                  .filter(Boolean)
                                                  .join('  ')
                                            : '—';
                                    const proxyStatusLabel = !hasProxy
                                        ? 'No proxy'
                                        : v
                                          ? v.dead
                                              ? getProxyErrorLabel(v)
                                              : 'Verified' // specific label e.g. "Auth failed"
                                          : live
                                            ? 'Checking…'
                                            : '—';
                                    const failTooltip =
                                        hasProxy && v?.dead
                                            ? getProxyErrorMessage(v)
                                            : undefined;
                                    const isHovered = hoveredSlot === i;

                                    return (
                                        <TableRow
                                            key={i}
                                            onMouseEnter={() => onHoverSlot(i)}
                                            onMouseLeave={() =>
                                                onHoverSlot(null)
                                            }
                                            className={cn(
                                                'text-[13px] h-10',
                                                isHovered &&
                                                    'bg-amber-400/15 outline outline-1 outline-amber-400/40',
                                            )}
                                        >
                                            {/* # */}
                                            <TableCell className='py-0 font-mono text-muted-foreground/60 w-9'>
                                                {i}
                                            </TableCell>

                                            {/* Proxy — optional label on top + proxy line below */}
                                            <TableCell className='py-1 w-40'>
                                                <div className='flex flex-col gap-1'>
                                                    {/* Label / nickname — hidden by default, shown when Labels toggle is on */}
                                                    {showProxyLabels && (
                                                        <Input
                                                            value={label}
                                                            onChange={(e) =>
                                                                setLabelValues(
                                                                    (prev) => {
                                                                        const n =
                                                                            [
                                                                                ...prev,
                                                                            ];
                                                                        n[i] =
                                                                            e.target.value;
                                                                        return n;
                                                                    },
                                                                )
                                                            }
                                                            placeholder='Nickname…'
                                                            title='Optional label for this proxy — shown in the cell grid'
                                                            className='h-5 text-[10px] px-2 border-border/30 bg-input/20 hover:border-amber-500/30 focus:border-amber-500/60 focus:bg-input/40 italic text-amber-400/80 placeholder:text-muted-foreground/40 placeholder:not-italic'
                                                        />
                                                    )}
                                                    {/* Proxy line */}
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Input
                                                                value={rawProxy}
                                                                onChange={(e) => {
                                                                    setProxyValues(
                                                                        (prev) => {
                                                                            const n = [...prev];
                                                                            n[i] = e.target.value;
                                                                            return n;
                                                                        },
                                                                    );
                                                                    scheduleVerify(i);
                                                                }}
                                                                onKeyDown={(
                                                                    e,
                                                                ) =>
                                                                    e.key ===
                                                                        'Enter' &&
                                                                    commitProxy(
                                                                        i,
                                                                        rawProxy,
                                                                    )
                                                                }
                                                                placeholder='host:port…'
                                                                className={cn(
                                                                    'h-6 text-[10px] font-mono px-2 border-border/40 bg-input/30 hover:border-border/80 focus-visible:ring-0 focus:border-primary/60 focus:bg-input/40',
                                                                    parsedProxy &&
                                                                        !proxyValid &&
                                                                        'text-destructive',
                                                                )}
                                                            />
                                                        </TooltipTrigger>
                                                        {parsedProxy &&
                                                            !proxyValid && (
                                                                <TooltipContent className='max-w-56'>
                                                                    Invalid
                                                                    proxy
                                                                    format.
                                                                    Expected:
                                                                    <br />
                                                                    <code>
                                                                        user:pass@host:port
                                                                    </code>{' '}
                                                                    or{' '}
                                                                    <code>
                                                                        host:port:user:pass
                                                                    </code>
                                                                </TooltipContent>
                                                            )}
                                                    </Tooltip>
                                                </div>
                                            </TableCell>

                                            {/* IP / Geo — click to copy the IP address */}
                                            <TableCell className='py-0 max-w-0 overflow-hidden'>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button
                                                            onClick={() =>
                                                                v &&
                                                                !v.dead &&
                                                                navigator.clipboard
                                                                    .writeText(
                                                                        v.ip,
                                                                    )
                                                                    .catch(
                                                                        () => {},
                                                                    )
                                                            }
                                                            className={cn(
                                                                'truncate block font-mono text-xs text-muted-foreground w-full text-left',
                                                                v && !v.dead
                                                                    ? 'cursor-pointer hover:text-primary'
                                                                    : 'cursor-default',
                                                            )}
                                                        >
                                                            {geoDisplay}
                                                        </button>
                                                    </TooltipTrigger>
                                                    {v && !v.dead && (
                                                        <TooltipContent>
                                                            IP: {v.ip} · {v.geo}
                                                            <br />
                                                            <span className='opacity-60'>
                                                                Click to copy IP
                                                            </span>
                                                        </TooltipContent>
                                                    )}
                                                </Tooltip>
                                            </TableCell>

                                            {/* Proxy Status */}
                                            <TableCell className='py-0 overflow-hidden'>
                                                <div className='flex items-center gap-1'>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <span
                                                                className={cn(
                                                                    'text-xs font-semibold cursor-default whitespace-nowrap',
                                                                    hasProxy &&
                                                                        v?.dead
                                                                        ? 'text-destructive'
                                                                        : hasProxy &&
                                                                            v
                                                                          ? 'text-[hsl(var(--success))]'
                                                                          : hasProxy &&
                                                                              live
                                                                            ? 'text-[hsl(var(--warning))]'
                                                                            : 'text-muted-foreground/50',
                                                                )}
                                                            >
                                                                {
                                                                    proxyStatusLabel
                                                                }
                                                            </span>
                                                        </TooltipTrigger>
                                                        {failTooltip && (
                                                            <TooltipContent
                                                                side='top'
                                                                className='max-w-64'
                                                            >
                                                                {failTooltip}
                                                            </TooltipContent>
                                                        )}
                                                    </Tooltip>
                                                </div>
                                            </TableCell>

                                            {/* URL — local edit state prevents controlled-input focus loss mid-keystroke */}
                                            <TableCell className='py-0 max-w-0 overflow-hidden'>
                                                <Input
                                                    value={
                                                        urlEditing.has(i)
                                                            ? urlEditing.get(i)!
                                                            : displayUrl
                                                    }
                                                    onChange={(e) =>
                                                        setUrlEditing((prev) =>
                                                            new Map(prev).set(
                                                                i,
                                                                e.target.value,
                                                            ),
                                                        )
                                                    }
                                                    onFocus={() =>
                                                        setUrlEditing((prev) =>
                                                            new Map(prev).set(
                                                                i,
                                                                displayUrl,
                                                            ),
                                                        )
                                                    }
                                                    onBlur={() => {
                                                        const val =
                                                            urlEditing.get(i);
                                                        setUrlEditing(
                                                            (prev) => {
                                                                const m =
                                                                    new Map(
                                                                        prev,
                                                                    );
                                                                m.delete(i);
                                                                return m;
                                                            },
                                                        );
                                                        if (val !== undefined) {
                                                            setUrlValues(
                                                                (prev) => {
                                                                    const n = [
                                                                        ...prev,
                                                                    ];
                                                                    n[i] = val;
                                                                    return n;
                                                                },
                                                            );
                                                        }
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            const val =
                                                                urlEditing.get(
                                                                    i,
                                                                ) ?? displayUrl;
                                                            commitUrl(i, val);
                                                            setUrlEditing(
                                                                (prev) => {
                                                                    const m =
                                                                        new Map(
                                                                            prev,
                                                                        );
                                                                    m.delete(i);
                                                                    return m;
                                                                },
                                                            );
                                                        }
                                                    }}
                                                    placeholder='https://…'
                                                    title={
                                                        live
                                                            ? 'Press Enter to navigate'
                                                            : 'Press Enter to store URL'
                                                    }
                                                    className={cn(
                                                        'h-6 text-[10px] font-mono px-2 border-border/40 bg-input/30 text-foreground hover:border-border/80 focus-visible:ring-0 focus:border-primary/60 focus:bg-input/50',
                                                    )}
                                                />
                                            </TableCell>

                                            {/* Browser Status — raw browser load state ONLY (not combined with proxy).
                        Folding proxy verification in here previously made "error" stick even
                        after a successful reload, because a dead-proxy result overrode the
                        live browser state. Proxy health is shown in its own column. */}
                                            <TableCell className='py-0'>
                                                {(() => {
                                                    // Map raw browser status to a display color — independent of proxy state
                                                    const browserColorMap: Record<
                                                        string,
                                                        string
                                                    > = {
                                                        live: STATUS_COLOR.live,
                                                        loading:
                                                            STATUS_COLOR.loading,
                                                        dead: STATUS_COLOR.error,
                                                        error: STATUS_COLOR.error,
                                                        idle: STATUS_COLOR.idle,
                                                    };
                                                    const rawStatus = live
                                                        ? (status ?? 'idle')
                                                        : 'empty';
                                                    const color =
                                                        browserColorMap[
                                                            rawStatus
                                                        ] ?? STATUS_COLOR.empty;
                                                    const label =
                                                        rawStatus === 'dead'
                                                            ? 'error'
                                                            : rawStatus;
                                                    return (
                                                        <div className='flex items-center gap-1.5'>
                                                            <div
                                                                className={cn(
                                                                    'w-1.5 h-1.5 rounded-full shrink-0',
                                                                    rawStatus ===
                                                                        'loading' &&
                                                                        'status-pulse',
                                                                )}
                                                                style={{
                                                                    background:
                                                                        color,
                                                                }}
                                                            />
                                                            <span
                                                                className='text-s font-medium'
                                                                style={{
                                                                    color:
                                                                        rawStatus ===
                                                                        'empty'
                                                                            ? undefined
                                                                            : color,
                                                                }}
                                                            >
                                                                {label}
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
                                            </TableCell>

                                            {/* Quick Actions */}
                                            <TableCell className='py-0'>
                                                <div className='flex gap-1'>
                                                    {live ? (
                                                        <>
                                                            <ActionBtn
                                                                title='Back'
                                                                onClick={() =>
                                                                    window.panoptly.cell.navigateBack(
                                                                        i,
                                                                    )
                                                                }
                                                            >
                                                                <ChevronLeft className='h-3 w-3' />
                                                            </ActionBtn>
                                                            <ActionBtn
                                                                title='Forward'
                                                                onClick={() =>
                                                                    window.panoptly.cell.navigateForward(
                                                                        i,
                                                                    )
                                                                }
                                                            >
                                                                <ChevronRight className='h-3 w-3' />
                                                            </ActionBtn>
                                                            <ReloadAction
                                                                slotIndex={i}
                                                                isLoading={status === 'loading'}
                                                                navUrl={displayUrl}
                                                                rawProxy={rawProxy}
                                                            />
                                                            <ActionBtn
                                                                title={
                                                                    muted
                                                                        ? 'Unmute this cell'
                                                                        : 'Mute this cell'
                                                                }
                                                                onClick={() =>
                                                                    window.panoptly.cell.setMuted(
                                                                        i,
                                                                        !muted,
                                                                    )
                                                                }
                                                            >
                                                                {muted ? (
                                                                    <VolumeX className='h-3 w-3 text-amber-400' />
                                                                ) : (
                                                                    <Volume2 className='h-3 w-3' />
                                                                )}
                                                            </ActionBtn>
                                                            <ActionBtn
                                                                title='Close cell'
                                                                danger
                                                                onClick={() =>
                                                                    onCloseCell(
                                                                        i,
                                                                    )
                                                                }
                                                            >
                                                                <X className='h-3 w-3' />
                                                            </ActionBtn>
                                                        </>
                                                    ) : (
                                                        <Button
                                                            size='xs'
                                                            variant='outline'
                                                            onClick={() =>
                                                                window.panoptly.cell.launch(
                                                                    i,
                                                                    rawProxy,
                                                                    displayUrl ||
                                                                        'about:blank',
                                                                )
                                                            }
                                                        >
                                                            <Plus className='h-3 w-3' />{' '}
                                                            Launch
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                },
                            )}
                        </TableBody>
                    </Table>
                </ScrollArea>
            </div>
        </TooltipProvider>
    );
}

// ── Helpers ────────────────────────────────────────────────────────────────

function SortableTh({
    col,
    sortCol,
    sortDir,
    onSort,
    children,
    className,
}: {
    col: SortCol;
    sortCol: SortCol;
    sortDir: SortDir;
    onSort: (c: SortCol) => void;
    children: React.ReactNode;
    className?: string;
}): JSX.Element {
    const active = col === sortCol;
    return (
        <TableHead
            className={cn(
                'py-0 text-[13px] h-8 cursor-pointer select-none hover:text-foreground',
                active && 'text-primary',
                className,
            )}
            onClick={() => onSort(col)}
        >
            {children}
            <span className='ml-1 text-[10px] opacity-50'>
                {active ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}
            </span>
        </TableHead>
    );
}

function MultiFilterDropdown({
    values,
    options,
    onChange,
    placeholder,
    maxLen,
    onOpenChange,
}: {
    values: string[];
    options: string[];
    onChange: (v: string[]) => void;
    placeholder?: string;
    maxLen?: number;
    onOpenChange?: (open: boolean) => void;
}): JSX.Element {
    const active = values.length > 0;
    const toggle = (opt: string): void => {
        if (values.includes(opt)) onChange(values.filter((v) => v !== opt));
        else onChange([...values, opt]);
    };
    const label = active
        ? values.length === 1
            ? maxLen && values[0].length > maxLen
                ? values[0].slice(0, maxLen - 1) + '…'
                : values[0]
            : `${placeholder ?? 'Filter'} (${values.length})`
        : (placeholder ?? 'Filter');
    return (
        <DropdownMenu onOpenChange={onOpenChange}>
            <DropdownMenuTrigger asChild>
                <button
                    className={cn(
                        'flex items-center whitespace-nowrap outline-none cursor-pointer transition-colors',
                        TOOLBAR_TRIGGER_CLASS,
                        active &&
                            'text-[hsl(var(--ring))] border-[hsl(var(--ring))]/50',
                    )}
                >
                    {label}
                    <ChevronDown className={TOOLBAR_CHEVRON_CLASS} />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align='start'
                className='min-w-[150px] text-[13px]'
            >
                {options.length === 0 && (
                    <div className='px-2.5 py-2 text-muted-foreground/50 text-[13px]'>
                        No values
                    </div>
                )}
                {options.map((opt) => (
                    <DropdownMenuCheckboxItem
                        key={opt}
                        checked={values.includes(opt)}
                        onCheckedChange={() => toggle(opt)}
                        onSelect={(e) => e.preventDefault()}
                        className='text-[13px]'
                    >
                        {maxLen && opt.length > maxLen
                            ? opt.slice(0, maxLen - 1) + '…'
                            : opt}
                    </DropdownMenuCheckboxItem>
                ))}
                {active && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className='text-[13px] text-muted-foreground'
                            onSelect={() => onChange([])}
                        >
                            Clear filter
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function ReloadAction({
    slotIndex,
    isLoading,
    navUrl,
    rawProxy,
}: {
    slotIndex: number;
    isLoading: boolean;
    navUrl: string;
    rawProxy: string;
}): JSX.Element {
    const [open, setOpen] = useState(false);
    const overlay = useCellOverlay();

    const handleOpenChange = (o: boolean): void => {
        setOpen(o);
        overlay(o);
    };

    return (
        <DropdownMenu open={open} onOpenChange={handleOpenChange}>
            <DropdownMenuTrigger asChild>
                <Button
                    variant='ghost'
                    size='iconXs'
                    title={
                        isLoading
                            ? 'Stop (right-click for more options)'
                            : 'Reload (right-click for more options)'
                    }
                    onPointerDown={(e) => {
                        if (e.button === 0) e.preventDefault();
                    }}
                    onClick={() =>
                        window.panoptly.cell.reload(slotIndex, 'normal')
                    }
                    onContextMenu={(e) => {
                        e.preventDefault();
                        handleOpenChange(true);
                    }}
                >
                    {isLoading ? (
                        <X className='h-3 w-3' />
                    ) : (
                        <RotateCcw className='h-3 w-3' />
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='start' className='w-56'>
                <DropdownMenuItem
                    onClick={() =>
                        window.panoptly.cell.reload(slotIndex, 'normal')
                    }
                >
                    Reload
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() =>
                        window.panoptly.cell.reload(slotIndex, 'hard')
                    }
                >
                    Hard reload (ignore cache)
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onClick={() =>
                        window.panoptly.cell.reload(
                            slotIndex,
                            'hard-clear-cookies',
                        )
                    }
                >
                    Hard reload + clear cookies
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() =>
                        window.panoptly.cell.reload(slotIndex, 'clear-all')
                    }
                >
                    Clear all &amp; reload
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onClick={() =>
                        window.panoptly.cell.launch(
                            slotIndex,
                            rawProxy,
                            navUrl || 'about:blank',
                            false,
                        )
                    }
                >
                    Relaunch — fresh session
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() =>
                        window.panoptly.cell.launch(
                            slotIndex,
                            rawProxy,
                            navUrl || 'about:blank',
                            true,
                        )
                    }
                >
                    Relaunch — reuse session
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function ActionBtn({
    children,
    onClick,
    title,
    danger,
}: {
    children: React.ReactNode;
    onClick: () => void;
    title?: string;
    danger?: boolean;
}): JSX.Element {
    return (
        <Button
            variant='ghost'
            size='iconXs'
            title={title}
            className={cn(
                danger && 'hover:text-destructive hover:bg-destructive/10',
            )}
            onClick={onClick}
        >
            {children}
        </Button>
    );
}
