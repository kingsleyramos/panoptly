/**
 * Proxy-verification helpers:
 *   - direct-IP cache + freshness check (CONC-5 network-signature guard)
 *   - getRealPublicIp — machine's real exit IP, fetched directly (no cell proxy)
 *   - testProxyLine  — standalone throwaway-session probe (PROXIES_TEST IPC)
 *   - verifyProxy    — verify ONE live cell's exit IP + leak/WebRTC/identity
 *
 * `verifyProxy()` moved here from index.ts once its dependencies (`applyCellIdentity`,
 * `frameReady`, `probeCellWebRtc`, `verifiedCountryBySlot`) landed in cellEmulation.ts.
 * It uses no index.ts-private state (no mainWindow / pushGridState / claimSlot), so the
 * launch + verify-all IPC handlers in index.ts now import it from here.
 * `clearVerified()` moved to rendererPush.ts alongside `safeSend`.
 *
 * `directIpCache` is exported as a live `let` binding (readable directly) with a
 * `setDirectIpCache` setter, kept from when `verifyProxy` lived across the module
 * boundary; `verifyProxy` now writes the cache directly.
 */

import {net, session as electronSession} from 'electron';
import type {Session} from 'electron';
import {networkInterfaces} from 'os';
import {IPC} from '../shared/ipc';
import {getSettings} from './settingsStore';
import {log} from './log';
import {parseProxyLine} from '../shared/proxyParser';
import {parseEchoResponse} from '../shared/echoParse';
import {ECHO_HEADERS} from '../shared/echoFetch';
import {evaluateEgress} from '../shared/leakCheck';
import {proxyRulesFor} from '../shared/proxyRules';
import {resolveProxyCreds} from './proxyCredCache';
import {rememberProxyCreds, sessionCredentials, activeCells} from './cellRegistry';
import {safeSend} from './rendererPush';
import {frameReady, probeCellWebRtc, verifiedCountryBySlot, applyCellIdentity} from './cellEmulation';
import type {CellProxyVerifiedPayload, ProxyTestResult} from '../shared/types';

const DIRECT_IP_TTL_MS = 60_000;

// The machine's real (unmasked) public IP, fetched DIRECTLY (no proxy) via the
// echo service. It's the reference for leak detection AND the answer for no-proxy
// cells (they all exit on this one IP). Hitting the echo per-cell rate-limits it,
// so it's cached with a short TTL.
// CONC-5: the cache also carries a network signature (the set of active interface
// addresses). A proxy/VPN/network flip changes that set, so the cached real IP from
// network-A must NOT be compared against exit IPs on network-B for up to a minute —
// the comment "re-fetched if the network changes" was aspirational (nothing watched
// the network). A cache entry is only valid while its `netSig` still matches.
export let directIpCache: {result: CellProxyVerifiedPayload; at: number; netSig: string} | null = null;
let realIpInFlight: Promise<string | null> | null = null;

export function setDirectIpCache(v: {result: CellProxyVerifiedPayload; at: number; netSig: string} | null): void {
    directIpCache = v;
}

/** A signature of the machine's current network identity: the sorted set of active
 *  (non-internal) interface addresses. Changes on a VPN connect/disconnect or a
 *  network switch — the events that invalidate a cached real IP (CONC-5). */
export function networkSignature(): string {
    const addrs: string[] = [];
    for (const ifaces of Object.values(networkInterfaces())) {
        for (const ni of ifaces ?? []) {
            if (!ni.internal) addrs.push(`${ni.family}:${ni.address}`);
        }
    }
    return addrs.sort().join(',');
}

/** True if `directIpCache` is present, within TTL, AND still on the same network. */
export function directIpCacheFresh(): boolean {
    return (
        !!directIpCache &&
        Date.now() - directIpCache.at < DIRECT_IP_TTL_MS &&
        directIpCache.netSig === networkSignature()
    );
}

/** Fetch (or reuse) the machine's real public IP — a DIRECT echo fetch over
 *  net.fetch, never through a cell's proxy. Concurrent callers share one in-flight
 *  request so N proxied cells verifying at once don't each hit the echo. Returns
 *  null if the real IP can't be determined (offline / echo down), in which case a
 *  leak can't be proven either way. */
export async function getRealPublicIp(): Promise<string | null> {
    if (directIpCacheFresh() && directIpCache!.result.ip) {
        return directIpCache!.result.ip;
    }
    if (realIpInFlight) return realIpInFlight;
    realIpInFlight = (async () => {
        try {
            const res = await Promise.race([
                net.fetch(getSettings().ipEchoUrl, {headers: ECHO_HEADERS}),
                new Promise<never>((_, rej) =>
                    setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
                ),
            ]);
            if (!res.ok) return null;
            const data = (await res.json()) as Record<string, unknown>;
            const parsed = parseEchoResponse(data);
            if (!parsed.ip) return null;
            // Seed the direct cache so no-proxy cells reuse this real IP too.
            directIpCache = {
                result: {slotIndex: -1, ...parsed, dead: false, direct: true, leakChecked: true},
                at: Date.now(),
                netSig: networkSignature(),
            };
            return parsed.ip;
        } catch (err) {
            // A failed real-IP fetch silently downgrades leak detection to
            // leakChecked:false ("can't prove either way"). Log so a field
            // report of "my IP leaked" has the fetch error for diagnosis.
            log.warn('leak.realip', 'real-IP fetch failed — leak detection downgraded', { err: String(err) })
            return null;
        } finally {
            realIpInFlight = null;
        }
    })();
    return realIpInFlight;
}

// ── Pre-launch proxy health test ─────────────────────────────────────────────
// Probe a proxy on a throwaway session before committing a cell to it. Mirrors
// verifyProxy's fetch/parse but returns a standalone result + latency instead of
// pushing to a slot, and cleans up its temporary session + credentials.
export async function testProxyLine(line: string): Promise<ProxyTestResult> {
    const proxy = parseProxyLine(line);
    if (!proxy.valid) return {line, ok: false, error: 'invalid'};
    resolveProxyCreds(proxy); // re-attach a redacted line's password from the session cache

    const partition = `proxytest-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
    const ses = electronSession.fromPartition(partition);
    try {
        await ses.setProxy({proxyRules: proxyRulesFor(proxy, getSettings().proxyFallbackDirect)});
        rememberProxyCreds(partition, proxy);

        const started = Date.now();
        const res = await Promise.race([
            ses.fetch(getSettings().ipEchoUrl, {headers: ECHO_HEADERS}),
            new Promise<never>((_, rej) =>
                setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
            ),
        ]);
        const latencyMs = Date.now() - started;

        if (!res.ok) {
            const isAuth = res.status === 407 || res.status === 403;
            return {line, ok: false, error: isAuth ? 'auth' : 'http', latencyMs};
        }
        const data = (await res.json()) as Record<string, unknown>;
        const {ip, geo, countryCode} = parseEchoResponse(data);
        return {line, ok: true, ip, geo, countryCode, latencyMs};
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {line, ok: false, error: msg === '__TIMEOUT__' ? 'timeout' : 'network'};
    } finally {
        sessionCredentials.delete(partition);
        try {
            await ses.clearStorageData();
        } catch {
            /* best-effort cleanup */
        }
    }
}

// ── Per-cell verification ────────────────────────────────────────────────────
// Verify ONE live cell: fetch the echo through its (proxied or direct) session,
// compare the exit IP to the machine's real IP for leak detection, fold in a real
// WebRTC probe, remember the proxied exit country for AUTO identity, and push the
// result to the slot — but only if that slot still holds the SAME cell (CONC-4).

export async function verifyProxy(slotIndex: number, ses: Session): Promise<void> {
    let result: CellProxyVerifiedPayload;
    // CONC-4: capture the cell that asked for this verification. The fetch below can
    // take up to 12 s; if the slot is closed+relaunched (or a parked cell remounted
    // there) during that window the producing cell is replaced by a NEW ActiveCell
    // object, so we must NOT paint the new cell's footer with this (old proxy's) exit
    // IP + a green "verified" badge. Every push goes through deliver(), which drops
    // the result unless the slot still holds the SAME cell. (Session identity is
    // insufficient: fromPartition('cell-N') returns the same Session across relaunches.)
    const cellAtEntry = activeCells.get(slotIndex);
    const deliver = (payload: CellProxyVerifiedPayload): void => {
        if (activeCells.get(slotIndex) === cellAtEntry) safeSend(IPC.CELL_PROXY_VERIFIED, payload);
    };
    // Configuration: does this cell have a proxy line at all? A no-proxy cell
    // fetches the echo DIRECTLY, so its result IS the user's REAL IP. A proxied
    // cell's exit IP is compared against the real IP below to detect a leak.
    const configuredDirect = !cellAtEntry?.proxy?.raw;

    if (configuredDirect && directIpCacheFresh()) {
        deliver({...directIpCache!.result, slotIndex});
        return;
    }
    // For direct cells use net.fetch (main-process privileged network) rather than
    // the cell's partitioned session — ses.fetch on a freshly-created partition is
    // unreliable (rate-limit / cert fingerprint differences) while net.fetch goes
    // through Electron's own stack and reliably returns the machine's real IP. Both
    // paths send the API-client UA (ECHO_HEADERS): a browser UA gets Cloudflare-403'd
    // by ipapi.co, which is what left the Exit IP blank. The proxied fetch must still
    // traverse the proxy, so the header override rides on ses.fetch — it changes only
    // the UA, not the route (the exit IP still reflects the proxy).
    const fetchFn = configuredDirect
        ? (url: string) => net.fetch(url, { headers: ECHO_HEADERS })
        : (url: string) => ses.fetch(url, { headers: ECHO_HEADERS });

    try {
        const started = Date.now();
        const res = await Promise.race([
            fetchFn(getSettings().ipEchoUrl),
            new Promise<never>((_, rej) =>
                setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
            ),
        ]);
        const latencyMs = Date.now() - started;

        if (!res.ok) {
            // For direct cells a failing echo service doesn't mean the connection
            // is broken — return the last-known cache so the exit IP stays visible,
            // flagged `stale` (M-12) so the UI shows it isn't freshly confirmed (the
            // network/VPN may have changed within the TTL).
            if (configuredDirect && directIpCache) {
                deliver({...directIpCache.result, slotIndex, stale: true});
                return;
            }
            // 407 = Proxy Authentication Required, 403 = Forbidden (wrong creds)
            const isAuthError = res.status === 407 || res.status === 403;
            result = {
                slotIndex,
                ip: '',
                geo: '',
                dead: true,
                errorType: isAuthError ? 'auth' : 'http',
                errorDetail: `HTTP ${res.status}`,
            };
        } else {
            const data = (await res.json()) as Record<string, unknown>;
            const echo = parseEchoResponse(data);
            const {ip} = echo;
            // Leak detection: compare the cell's exit IP against the machine's real
            // IP. For a no-proxy cell it's direct by definition (and IS the real IP).
            // For a proxied cell, fetch the real IP independently and compare — equal
            // means the proxy isn't masking (leak). `direct` reflects actual egress,
            // not config; `hasProxy` (renderer) tells intentional-direct from leak.
            const realIp = configuredDirect ? ip : await getRealPublicIp();
            const {direct, leakChecked} = evaluateEgress({
                hasProxy: !configuredDirect,
                exitIp: ip,
                realIp,
            });
            // Spread the whole parsed echo (ip/geo/countryCode/city + the rich
            // display-only fields) into the payload; the explicit fields below win.
            result = {slotIndex, ...echo, latencyMs, dead: false, direct, leakChecked};
            // Cache a successful direct result so sibling direct cells reuse it,
            // tagged with the current network signature (CONC-5).
            if (configuredDirect && ip) setDirectIpCache({result, at: Date.now(), netSig: networkSignature()});
        }
    } catch (err) {
        // For direct cells a transient network error doesn't mean the IP changed —
        // return the last-known cache so the exit IP stays visible during the blip,
        // flagged `stale` (M-12) so the UI shows it isn't freshly confirmed.
        if (configuredDirect && directIpCache) {
            deliver({...directIpCache.result, slotIndex, stale: true});
            return;
        }
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = msg === '__TIMEOUT__';
        result = {
            slotIndex,
            ip: '',
            geo: '',
            dead: true,
            errorType: isTimeout ? 'timeout' : 'network',
            errorDetail: isTimeout ? 'Timed out after 12s' : msg,
        };
    }

    // H-3: fold in a real WebRTC measurement when the cell has a loaded frame, so
    // the "WebRTC no leak" check reflects an actual probe (any real IP a candidate
    // exposed) instead of the global setting. No external STUN / no phone-home.
    const wc = cellAtEntry?.view.webContents;
    if (wc && !wc.isDestroyed() && frameReady.has(wc)) {
        const exposed = await probeCellWebRtc(wc);
        result.webrtcChecked = true;
        result.webrtcExposedIps = exposed;
        result.webrtcLeak = exposed.length > 0;
    }
    // M-13: remember a PROXIED cell's exit country so its identity can AUTO-match its
    // own proxy, and re-apply the identity if that just changed it. Gated on the cell
    // being configured with a proxy (configuredDirect=false) — a no-proxy cell is
    // intentionally on the real location and isn't auto-spoofed.
    if (activeCells.get(slotIndex) === cellAtEntry) {
        const cc = !result.dead && !configuredDirect ? (result.countryCode ?? '') : '';
        const prevCc = verifiedCountryBySlot.get(slotIndex) ?? '';
        if (cc) verifiedCountryBySlot.set(slotIndex, cc);
        else verifiedCountryBySlot.delete(slotIndex);
        if (cc !== prevCc && wc && !wc.isDestroyed()) applyCellIdentity(wc, slotIndex);
    }
    deliver(result);
    // Retain a verify record for diagnostics — the exact data a "leaked my IP"
    // field report needs (which exit IP was seen vs the real IP comparison).
    log.info('cell.verify', 'proxy verified', {
        slot: slotIndex,
        direct: result.direct,
        leakChecked: result.leakChecked,
        dead: result.dead,
        ip: result.ip,
    });
}
