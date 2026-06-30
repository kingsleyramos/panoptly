import type { SessionFile, ParkReason } from './types';

/**
 * Type-guard that validates a parsed JSON blob is a readable SessionFile.
 * Guards against hostile/garbage workspace files before they mint sessions or
 * destroy live state (rejects files with oversized grids, missing layout, etc.).
 */
export function isValidSessionFile(file: unknown): file is SessionFile {
    if (!file || typeof file !== 'object') return false;
    const f = file as Record<string, unknown>;
    if (f.version !== 1 && f.version !== 2) return false;
    const layout = f.layout as Record<string, unknown> | null;
    if (!layout || typeof layout !== 'object') return false;
    const positiveFiniteArray = (v: unknown): boolean =>
        Array.isArray(v) && v.length > 0 &&
        v.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0);
    if (!positiveFiniteArray(layout.columnWeights) || !positiveFiniteArray(layout.rowWeights)) return false;
    // Clamp the grid: reject a hostile/garbage file claiming a grid bigger than the
    // app supports (matches the GRID_SET_SIZE 30×20 bound) before it mints that many
    // sessions/views.
    if ((layout.columnWeights as unknown[]).length > 30 || (layout.rowWeights as unknown[]).length > 20) return false;
    if (!Array.isArray(f.cells)) return false;
    return true;
}

/** Coerce a (possibly legacy / untrusted) saved park reason to a current one.
 *  Old files used a now-removed 'restored' reason; anything not a real governor
 *  reason falls back to 'manual' (the user is the only non-governor parker). */
export function normalizeParkReason(r: unknown): ParkReason {
    return r === 'governor-cap' || r === 'governor-pressure' ? r : 'manual';
}
