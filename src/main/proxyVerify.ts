/**
 * Proxy-verification helpers that can stand alone without index.ts state:
 *   - direct-IP cache + freshness check (CONC-5 network-signature guard)
 *   - getRealPublicIp — machine's real exit IP, fetched directly (no cell proxy)
 *   - testProxyLine  — standalone throwaway-session probe (PROXIES_TEST IPC)
 *
 * `verifyProxy()` remains in index.ts because it depends on `applyCellIdentity`,
 * `frameReady`, and `probeCellWebRtc` — all pending future extractions.
 * `clearVerified()` moved to rendererPush.ts alongside `safeSend`.
 *
 * `directIpCache` is exported as a live `let` binding (readable directly)
 * with a `setDirectIpCache` setter so that index.ts's `verifyProxy` — which
 * also writes to the cache on a successful direct verify — can update it
 * without creating a circular import.
 */

import {net, session as electronSession} from 'electron';
import {networkInterfaces} from 'os';
import {getSettings} from './settingsStore';
import {log} from './log';
import {parseProxyLine} from '../shared/proxyParser';
import {parseEchoResponse} from '../shared/echoParse';
import {ECHO_HEADERS} from '../shared/echoFetch';
import {proxyRulesFor} from '../shared/proxyRules';
import {resolveProxyCreds} from './credStore';
import {rememberProxyCreds, sessionCredentials} from './cellRegistry';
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
    resolveProxyCreds(proxy); // hydrate a redacted line's password from the keychain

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
