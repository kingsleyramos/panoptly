/**
 * Per-cell device/location emulation: state, sync helpers, and identity
 * injection.
 *
 * Moved here from index.ts:
 *   emulationMode, viewportWidth, locationId (let + setters)
 *   cellOverrides, cellLocationOverride, verifiedCountryBySlot (const Maps)
 *   frameReady, deviceEmulated, lastEmuSig, cdpAttached (WeakSets/WeakMap)
 *   effectiveLocation, effectiveDevice
 *   emulationUserAgent, emulationParams
 *   syncCellEmulation, applyClientHints, applyEmulationToAll
 *   applyCellIdentity, probeCellWebRtc
 *   WEBRTC_PROBE
 *
 * Still in index.ts (pending further splits):
 *   wireEmulation — calls sendAgentStateTo (mirror.ts) from dom-ready
 *   applyWebRtcPolicy / reapplyWebRtcPolicyToLiveCells — settings-adjacent
 *   applySessionHardening — now imports effectiveLocation + emulationMode here
 */

import type {WebContents} from 'electron';
import type Electron from 'electron';
import {layoutAllCells} from './gridLayout';
import {activeCells} from './cellRegistry';
import {log} from './log';
import {computeViewportEmulation} from '../shared/emulation';
import {findLocation, locationForCountry, buildGeoInjection, buildLanguageInjection} from '../shared/locations';
import {buildClientHintsInjection} from '../shared/uaHints';
import {MOBILE_UA, DESKTOP_UA} from '../shared/constants';
import type {EmulationMode} from '../shared/types';

// ── Global emulation scalars ──────────────────────────────────────────────

export let emulationMode: EmulationMode = 'off'; // off | mobile | desktop
export let viewportWidth = 0; // 0 = auto (no viewport emulation); >0 = fixed width, scaled to fit
// The ALL-CELLS location override (the global picker). null = AUTO: each cell
// auto-spoofs an identity matching its OWN proxy's exit country (M-13). A location
// id forces every cell (without a per-cell override) to that city.
export let locationId: string | null = null;

export function setEmulationMode(v: EmulationMode): void { emulationMode = v; }
export function setViewportWidth(v: number): void { viewportWidth = v; }
export function setLocationId(v: string | null): void { locationId = v; }

// ── Per-cell override maps ─────────────────────────────────────────────────

// Per-cell overrides on top of the global emulation defaults, keyed by slot.
// viewportWidth: undefined = inherit global, 0 = force auto, >0 = fixed width.
// device: undefined = inherit global emulationMode, else forces this cell's class.
export const cellOverrides = new Map<number, {viewportWidth?: number; zoomFactor?: number; device?: EmulationMode}>();
// M-13: a per-cell location override (a built-in location id) — for locale testing.
// Present → this cell uses that city; absent → it inherits the global override, else
// AUTO from its proxy country. Reset = delete the entry.
export const cellLocationOverride = new Map<number, string>();
// The proxy exit country (2-letter) last seen for a slot, used to AUTO-derive that
// cell's location. Set from verifyProxy; absent ⇒ unknown ⇒ no auto spoof.
export const verifiedCountryBySlot = new Map<number, string>();

// ── Frame-readiness WeakSets ──────────────────────────────────────────────

// Device-metric emulation (enable/disableDeviceEmulation) hard-crashes the
// process when called on a WebContents that has no live render frame yet — i.e.
// a freshly created view before its first load. So we gate those calls on
// `frameReady` (set on the first `dom-ready`) and only `disable` the ones we
// actually `enabled` (`deviceEmulated`). The user-agent override has no such
// restriction and is set immediately, before the first request goes out.
export const frameReady = new WeakSet<WebContents>();
const deviceEmulated = new WeakSet<WebContents>();
// Last-applied emulation params per cell, so a resize tick can skip the
// (expensive) enableDeviceEmulation call when nothing actually changed.
const lastEmuSig = new WeakMap<WebContents, string>();
const cdpAttached = new WeakSet<WebContents>();

// ── Effective-value helpers ───────────────────────────────────────────────

/** The effective location for a cell (M-13): per-cell override > global override >
 *  AUTO from the cell's verified proxy country > none. */
export function effectiveLocation(slotIndex: number): ReturnType<typeof findLocation> {
    const override = cellLocationOverride.get(slotIndex);
    if (override) return findLocation(override);
    if (locationId) return findLocation(locationId);
    return locationForCountry(verifiedCountryBySlot.get(slotIndex));
}

/** The effective device class for a cell: its per-cell override, or the global. */
export function effectiveDevice(slotIndex: number): EmulationMode {
    return cellOverrides.get(slotIndex)?.device ?? emulationMode;
}

// ── Emulation helpers (pure-ish) ──────────────────────────────────────────

export function emulationUserAgent(mode: EmulationMode): string {
    return mode === 'mobile' ? MOBILE_UA : mode === 'desktop' ? DESKTOP_UA : '';
}

// Build the device-emulation parameters for a cell from the global emulation
// mode + viewport width + the cell's current pixel bounds. Mobile keeps its
// fixed device metric; otherwise a viewport width, if set, scales the page to fit
// the cell. Returns null when no emulation should be active.
function emulationParams(
    mode: EmulationMode,
    vw: number,
    b: Electron.Rectangle | null,
): Electron.Parameters | null {
    if (mode === 'mobile') {
        return {
            screenPosition: 'mobile',
            screenSize: {width: 390, height: 844}, // iPhone 14 Pro
            viewPosition: {x: 0, y: 0},
            deviceScaleFactor: 0, // 0 = use the device default
            viewSize: {width: 0, height: 0},
            scale: 1,
        };
    }
    if (b) {
        const vp = computeViewportEmulation(vw, b.width, b.height);
        if (vp) {
            return {
                screenPosition: 'desktop',
                screenSize: {width: vp.width, height: vp.height},
                viewPosition: {x: 0, y: 0},
                deviceScaleFactor: 0, // 0 = use the device default
                viewSize: {width: 0, height: 0},
                scale: vp.scale,
            };
        }
    }
    return null;
}

// ── syncCellEmulation ─────────────────────────────────────────────────────

// Apply (or clear) device-metric emulation for one cell at its current bounds.
// No-op until the frame is ready — enable/disableDeviceEmulation crash on a WC
// with no committed render frame. Re-applied from `dom-ready` (wireEmulation)
// and on every relayout (layoutAllCells), so the scale tracks cell resizes.
export function syncCellEmulation(
    wc: WebContents,
    b: Electron.Rectangle | null,
    slotIndex: number,
): void {
    if (wc.isDestroyed()) return;
    const ov = cellOverrides.get(slotIndex);
    // Page zoom — safe regardless of frame state.
    try {
        wc.setZoomFactor(ov?.zoomFactor ?? 1);
    } catch {
        /* zoom unsupported in this state — ignore */
    }
    if (!frameReady.has(wc)) return;
    // Per-cell viewport + device override the global defaults (undefined = inherit).
    const vw = ov?.viewportWidth ?? viewportWidth;
    const p = emulationParams(effectiveDevice(slotIndex), vw, b);
    if (p) {
        // Only re-emulate when the computed params changed (a drag fires
        // layoutAllCells every ~8 ms; most ticks don't change the size class).
        const sig = JSON.stringify(p);
        if (lastEmuSig.get(wc) !== sig) {
            wc.enableDeviceEmulation(p);
            deviceEmulated.add(wc);
            lastEmuSig.set(wc, sig);
        }
    } else if (deviceEmulated.has(wc)) {
        wc.disableDeviceEmulation();
        deviceEmulated.delete(wc);
        lastEmuSig.delete(wc);
    }
}

// ── applyClientHints ──────────────────────────────────────────────────────

// M-3: override navigator.userAgentData in the cell so it agrees with the emulated
// UA (mobile=Safari → none; desktop=Chrome/Windows → matching). Needs a live frame;
// re-injected per navigation (the page context resets). The Sec-CH-UA* REQUEST
// headers are aligned separately in applySessionHardening's onBeforeSendHeaders.
export function applyClientHints(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed() || !frameReady.has(wc)) return;
    const src = buildClientHintsInjection(effectiveDevice(slotIndex));
    if (!src) return;
    void wc.executeJavaScript(src, true).catch(() => { /* page navigated mid-inject */ });
}

// ── applyEmulationToAll ───────────────────────────────────────────────────

// Re-apply UA to every live cell after a mode change, then relayout so device
// metrics (which depend on each cell's bounds) are recomputed in one place.
export function applyEmulationToAll(): void {
    for (const cell of activeCells.values()) {
        if (!cell.view.webContents.isDestroyed())
            // A cell with a device override keeps its own UA, not the global one.
            cell.view.webContents.setUserAgent(emulationUserAgent(effectiveDevice(cell.slotIndex)));
    }
    layoutAllCells();
}

// ── applyCellIdentity ─────────────────────────────────────────────────────

/** Apply the full non-IP identity (Intl locale + timezone + geo + navigator.language)
 *  to a cell so it is CONSISTENT with the spoofed location — anti-fraud scripts cross-
 *  check IP geo against timezone/locale/geo, so a mismatch deanonymizes even behind a
 *  perfect proxy (residual-risk #2). Two mechanisms:
 *   • Intl locale + timezone via CDP Emulation (engine-level, undetectable, passes
 *     THROUGH the cell's permission layer) — H-4 + M-4 (Intl part).
 *   • geo + navigator.language(s) via a JS shim — the geo shim is REQUIRED because the
 *     cell denies the geolocation permission (the engine override would be gated off),
 *     and it adds the navigator.language override (M-2 mechanism + M-4). Injected once
 *     the frame is ready and re-injected per navigation (the page context resets).
 *  Fire-and-forget; lazily attaches the debugger only when a location is in play.
 *  (NB: the JS shim runs at dom-ready, not document-start — a CDP Page-domain
 *  document-start script clashes with an external CDP client; the residual parse-time
 *  race is noted. M-13 will make the location per-cell.) */
export function applyCellIdentity(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed()) return;
    const loc = effectiveLocation(slotIndex); // M-13: per-cell override > global > auto-from-proxy
    if (loc || cdpAttached.has(wc)) {
        try {
            if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
            cdpAttached.add(wc);
            // Empty values clear the override when the location is cleared.
            void wc.debugger.sendCommand('Emulation.setTimezoneOverride', { timezoneId: loc?.timezone ?? '' })
                .catch((err) => log.warn('cell.identity', 'setTimezoneOverride failed', { slot: slotIndex, err: String(err) }));
            void wc.debugger.sendCommand('Emulation.setLocaleOverride', loc ? { locale: loc.locale } : {})
                .catch((err) => log.warn('cell.identity', 'setLocaleOverride failed', { slot: slotIndex, err: String(err) }));
        } catch (err) {
            log.warn('cell.identity', 'debugger attach failed — locale/timezone not spoofed', { slot: slotIndex, err: String(err) });
        }
    }
    // geo + navigator.language shim — needs a live frame (dom-ready); a launch-time
    // call (frame not ready) is a no-op here and the dom-ready call does the inject.
    if (loc && frameReady.has(wc) && !wc.isDestroyed()) {
        const source = `${buildGeoInjection(loc.lat, loc.lng)}\n${buildLanguageInjection(loc.locale)}`;
        void wc.executeJavaScript(source, true).catch(() => { /* page navigated away mid-inject */ });
    }
}

// ── WebRTC probe ──────────────────────────────────────────────────────────

// H-3: an in-cell WebRTC measurement (no external STUN, no phone-home). Open an
// RTCPeerConnection, gather ICE candidates, and return any that expose a REAL
// (non-mDNS) IP. With the guard + Chrome's mDNS host obfuscation this is empty; a
// non-empty result means a real address leaked out-of-band of the proxy. Runs in
// the cell so it measures the actual page environment, replacing the old check that
// was green purely from the global setting. The candidate-string parse is pure.
const WEBRTC_PROBE = `(() => new Promise((resolve) => {
  const ips = new Set();
  let pc;
  try { pc = new RTCPeerConnection({ iceServers: [] }); } catch (e) { resolve([]); return; }
  const finish = () => { try { pc.close(); } catch (e) {} resolve(Array.from(ips)); };
  const V4 = /(25[0-5]|2[0-4]\\d|1?\\d?\\d)(\\.(25[0-5]|2[0-4]\\d|1?\\d?\\d)){3}/;
  const V6 = /([A-Fa-f0-9]{1,4}:){2,}[A-Fa-f0-9]{1,4}/;
  pc.onicecandidate = (e) => {
    if (!e.candidate) { finish(); return; }
    const addr = e.candidate.address || '';
    const str = e.candidate.candidate || '';
    if (/\\.local/i.test(addr) || /\\.local/i.test(str)) return; // mDNS host candidate — no real IP
    const m = str.match(V4) || str.match(V6) || addr.match(V4) || addr.match(V6);
    if (m) ips.add(m[0]);
  };
  pc.createDataChannel('');
  pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(finish);
} catch (e) { finish(); }
  setTimeout(finish, 1500);
}))()`;

/** Run the WebRTC probe in a cell and return the real IPs it exposed (empty = no
 *  leak). Best-effort: a torn-down / navigating frame resolves to []. */
export async function probeCellWebRtc(wc: WebContents): Promise<string[]> {
    if (wc.isDestroyed()) return [];
    try {
        const ips = (await wc.executeJavaScript(WEBRTC_PROBE, true)) as unknown;
        return Array.isArray(ips) ? ips.filter((x): x is string => typeof x === 'string') : [];
    } catch (err) {
        log.warn('cell.webrtc', 'WebRTC probe failed', { err: String(err) });
        return [];
    }
}
