/**
 * Per-cell device/location emulation: state, sync helpers, and identity
 * injection.
 *
 * Moved here from index.ts:
 *   emulationMode, viewportWidth, globalIdentity (let + setters)
 *   cellOverrides, cellIdentityOverride, verifiedCountryBySlot (const Maps)
 *   frameReady, deviceEmulated, lastEmuSig, cdpAttached (WeakSets/WeakMap)
 *   effectiveIdentity, effectiveIdentityInfo, effectiveDevice
 *   emulationUserAgent, emulationParams
 *   syncCellEmulation, applyClientHints, applyEmulationToAll
 *   applyCellIdentity, probeCellWebRtc
 *   WEBRTC_PROBE
 *
 * Still in index.ts (pending further splits):
 *   wireEmulation — calls sendAgentStateTo (mirror.ts) from dom-ready
 *   applyWebRtcPolicy / reapplyWebRtcPolicyToLiveCells — settings-adjacent
 *   applySessionHardening — now imports effectiveIdentity + emulationMode here
 */

import type {WebContents} from 'electron';
import type Electron from 'electron';
import {layoutAllCells} from './gridLayout';
import {activeCells} from './cellRegistry';
import {log} from './log';
import {computeViewportEmulation} from '../shared/emulation';
import {
    findLocation,
    locationForCountry,
    locationCountry,
    buildLanguageInjection,
    resolveIdentity,
    describeIdentity,
} from '../shared/locations';
import type {Location} from '../shared/locations';
import {buildClientHintsInjection} from '../shared/uaHints';
import {MOBILE_UA, DESKTOP_UA} from '../shared/constants';
import type {EmulationMode} from '../shared/types';
import type {IdentityConfig, ResolvedIdentity} from '../shared/types/emulation';

// ── Global emulation scalars ──────────────────────────────────────────────

export let emulationMode: EmulationMode = 'off'; // off | mobile | desktop
export let viewportWidth = 0; // 0 = auto (no viewport emulation); >0 = fixed width, scaled to fit
// The ALL-CELLS identity default (the global picker). {} = inherit → AUTO: each cell
// auto-spoofs an identity matching its OWN proxy's exit country (M-13). An explicit
// config forces every cell (without a per-cell override) to that identity.
export let globalIdentity: IdentityConfig = {};

export function setEmulationMode(v: EmulationMode): void { emulationMode = v; }
export function setViewportWidth(v: number): void { viewportWidth = v; }
export function setGlobalIdentity(v: IdentityConfig): void { globalIdentity = v; }

// ── Per-cell override maps ─────────────────────────────────────────────────

// Per-cell overrides on top of the global emulation defaults, keyed by slot.
// viewportWidth: undefined = inherit global, 0 = force auto, >0 = fixed width.
// device: undefined = inherit global emulationMode, else forces this cell's class.
export const cellOverrides = new Map<number, {viewportWidth?: number; zoomFactor?: number; device?: EmulationMode}>();
// M-13: a per-cell identity override. Present → this cell's axes override the global
// default (per-axis: an undefined axis still inherits the global, then AUTO). Absent →
// it fully inherits the global default, else AUTO from its proxy country. Reset = delete.
export const cellIdentityOverride = new Map<number, IdentityConfig>();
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
// DevTools coexistence: opening DevTools auto-detaches our webContents.debugger
// (Chromium allows one CDP client per target). We track that so applyCellIdentity
// falls back to JS shims while DevTools drives the channel, and re-attaches on close.
const cdpDetached = new WeakSet<WebContents>();
const dtWired = new WeakSet<WebContents>();

// ── Effective-value helpers ───────────────────────────────────────────────

/** Merge a cell's identity across scopes (per-axis: per-cell > global), returning
 *  the merged config plus the AUTO location derived from its proxy country. */
function mergedIdentity(slotIndex: number): {merged: IdentityConfig; autoLoc: Location | null} {
    const autoLoc = locationForCountry(verifiedCountryBySlot.get(slotIndex));
    const cell = cellIdentityOverride.get(slotIndex);
    const g = globalIdentity;
    const merged: IdentityConfig = {
        geoPosture: cell?.geoPosture ?? g.geoPosture,
        geoSource: cell?.geoSource ?? g.geoSource,
        locale: cell?.locale ?? g.locale,
        timezone: cell?.timezone ?? g.timezone,
        locks: cell?.locks ?? g.locks,
    };
    return {merged, autoLoc};
}

/** The fully-resolved identity a cell applies (M-13): per-cell axes > global axes >
 *  AUTO from the verified proxy country > block. */
export function effectiveIdentity(slotIndex: number): ResolvedIdentity {
    const {merged, autoLoc} = mergedIdentity(slotIndex);
    return resolveIdentity(merged, autoLoc);
}

/** Display name for the active geo source (preset label / custom label / AUTO city). */
function geoDisplayLabel(merged: IdentityConfig, autoLoc: Location | null): string | null {
    const src = merged.geoSource;
    if (src?.kind === 'preset') return findLocation(src.presetId)?.label.split(',')[0] ?? null;
    if (src?.kind === 'custom') return src.label ?? `${src.lat.toFixed(2)}, ${src.lng.toFixed(2)}`;
    if (merged.geoPosture === undefined && autoLoc) return autoLoc.label.split(',')[0]; // AUTO
    return null;
}

/** The ISO country of a cell's spoofed GEO location (for the geo-matches-proxy
 *  telltale) — from the preset, the custom hit's country, or the AUTO city. */
function geoCountry(merged: IdentityConfig, autoLoc: Location | null): string | null {
    const src = merged.geoSource;
    if (src?.kind === 'preset') { const l = findLocation(src.presetId); return l ? locationCountry(l) : null; }
    if (src?.kind === 'custom') return src.country ?? null;
    if (merged.geoPosture === undefined && autoLoc) return locationCountry(autoLoc);
    return null;
}

/** Everything the grid/inspector need to display a cell's identity. */
export function effectiveIdentityInfo(slotIndex: number): {
    resolved: ResolvedIdentity;
    label: string;
    geoCountry: string | null;
    overridden: boolean;
} {
    const {merged, autoLoc} = mergedIdentity(slotIndex);
    const resolved = resolveIdentity(merged, autoLoc);
    return {
        resolved,
        label: describeIdentity(resolved, geoDisplayLabel(merged, autoLoc)),
        geoCountry: geoCountry(merged, autoLoc),
        overridden: cellIdentityOverride.has(slotIndex),
    };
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

/** JS geolocation shim — ONLY the DevTools-coexistence fallback (when DevTools has
 *  taken the CDP channel). The normal path uses CDP setGeolocationOverride, which is
 *  undetectable; this shim is a detectable stopgap that only runs while the user has
 *  DevTools open (a debugging moment where detectability is moot). */
function buildGeoShim(lat: number, lng: number, accuracy: number): string {
    const la = Number(lat), lo = Number(lng), ac = Number(accuracy);
    return `(() => {
  if (!navigator.geolocation) return;
  const pos = { coords: { latitude: ${la}, longitude: ${lo}, accuracy: ${ac}, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() };
  navigator.geolocation.getCurrentPosition = (s) => { try { s && s(pos); } catch (e) {} };
  navigator.geolocation.watchPosition = (s) => { try { s && s(pos); } catch (e) {} return 0; };
})();`;
}
function buildGeoUnavailableShim(): string {
    return `(() => {
  if (!navigator.geolocation) return;
  const err = { code: 2, message: 'Position unavailable', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
  navigator.geolocation.getCurrentPosition = (_s, e) => { try { e && e(err); } catch (x) {} };
  navigator.geolocation.watchPosition = (_s, e) => { try { e && e(err); } catch (x) {} return 0; };
})();`;
}

/** DevTools-coexistence fallback: apply geo + navigator.language via JS shims when we
 *  can't use CDP (DevTools holds the channel). Timezone/Intl-locale can't be shimmed
 *  in JS — the user can drive those in DevTools' own Sensors panel meanwhile. */
function applyIdentityShims(wc: WebContents, id: ResolvedIdentity): void {
    if (wc.isDestroyed() || !frameReady.has(wc)) return;
    const parts: string[] = [];
    if (id.geoPosture === 'spoof' && id.lat != null && id.lng != null) parts.push(buildGeoShim(id.lat, id.lng, id.accuracy));
    else if (id.geoPosture === 'unavailable') parts.push(buildGeoUnavailableShim());
    if (id.locale) parts.push(buildLanguageInjection(id.locale));
    if (parts.length) void wc.executeJavaScript(parts.join('\n'), true).catch(() => { /* navigated mid-inject */ });
}

/** Wire the DevTools-coexistence listeners ONCE per WebContents: opening DevTools
 *  auto-detaches our debugger (Chromium: one CDP client per target) → fall back to JS
 *  shims; closing DevTools → re-attach + re-apply the engine overrides. */
function wireDevtoolsFallback(wc: WebContents, slotIndex: number): void {
    if (dtWired.has(wc)) return;
    dtWired.add(wc);
    wc.debugger.on('detach', () => {
        cdpAttached.delete(wc);
        cdpDetached.add(wc);
        if (!wc.isDestroyed()) applyIdentityShims(wc, effectiveIdentity(slotIndex));
    });
    wc.on('devtools-closed', () => {
        cdpDetached.delete(wc);
        if (!wc.isDestroyed()) applyCellIdentity(wc, slotIndex);
    });
}

/** Apply the full non-IP identity (Intl locale + timezone + geolocation + navigator.
 *  language) to a cell so it is CONSISTENT with the spoofed location — anti-fraud
 *  scripts cross-check IP geo against timezone/locale/geo, so a mismatch deanonymizes
 *  even behind a perfect proxy (residual-risk #2). All engine-level via CDP Emulation
 *  (the same commands Chrome DevTools' Sensors panel uses — undetectable):
 *   • setTimezoneOverride / setLocaleOverride — Intl + clock.
 *   • setGeolocationOverride — posture-driven: spoof → fake coords; unavailable → {}
 *     (POSITION_UNAVAILABLE); block → clearGeolocationOverride (permission is denied).
 *  navigator.language(s) still needs a JS shim (setLocaleOverride drives Intl but not
 *  navigator.language reliably); it runs at dom-ready and re-injects per navigation.
 *  DevTools coexistence: while DevTools holds the CDP channel we fall back to JS shims.
 *  Fire-and-forget; lazily attaches the debugger only when an axis is in play. */
export function applyCellIdentity(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed()) return;
    wireDevtoolsFallback(wc, slotIndex);
    const id = effectiveIdentity(slotIndex); // per-cell axes > global > auto-from-proxy
    const active = id.geoPosture !== 'block' || id.locale !== null || id.timezone !== null;

    // DevTools drives CDP for this cell — use the JS-shim fallback, skip CDP.
    if (cdpDetached.has(wc)) { applyIdentityShims(wc, id); return; }

    if (active || cdpAttached.has(wc)) {
        try {
            if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
            cdpAttached.add(wc);
            const warn = (cmd: string) => (err: unknown) =>
                log.warn('cell.identity', `${cmd} failed`, { slot: slotIndex, err: String(err) });
            // Empty values clear the override when the axis is cleared.
            void wc.debugger.sendCommand('Emulation.setTimezoneOverride', { timezoneId: id.timezone ?? '' }).catch(warn('setTimezoneOverride'));
            void wc.debugger.sendCommand('Emulation.setLocaleOverride', id.locale ? { locale: id.locale } : {}).catch(warn('setLocaleOverride'));
            if (id.geoPosture === 'spoof' && id.lat != null && id.lng != null) {
                void wc.debugger.sendCommand('Emulation.setGeolocationOverride', { latitude: id.lat, longitude: id.lng, accuracy: id.accuracy }).catch(warn('setGeolocationOverride'));
            } else if (id.geoPosture === 'unavailable') {
                void wc.debugger.sendCommand('Emulation.setGeolocationOverride', {}).catch(warn('setGeolocationOverride')); // position unavailable
            } else {
                void wc.debugger.sendCommand('Emulation.clearGeolocationOverride').catch(warn('clearGeolocationOverride'));
            }
        } catch (err) {
            log.warn('cell.identity', 'debugger attach failed — falling back to JS shims', { slot: slotIndex, err: String(err) });
            applyIdentityShims(wc, id);
            return;
        }
    }
    // navigator.language(s) shim — needs a live frame (dom-ready); a launch-time call
    // (frame not ready) is a no-op and the dom-ready call does the inject.
    if (id.locale && frameReady.has(wc) && !wc.isDestroyed()) {
        void wc.executeJavaScript(buildLanguageInjection(id.locale), true).catch(() => { /* navigated mid-inject */ });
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
