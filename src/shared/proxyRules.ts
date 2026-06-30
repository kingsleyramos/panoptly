import type { ProxyConfig } from './types';

/**
 * Build the Chromium proxyRules string, honouring an optional scheme.
 * Plain HTTP keeps the bare `host:port` form; socks5/socks4/https get a prefix
 * (socks5 resolves DNS remotely, which avoids a local DNS leak).
 *
 * Opt-in only: a trailing `,direct` makes Chromium fall back to a DIRECT
 * connection when the proxy fails. OFF by default keeps the cell fail-closed.
 */
export function proxyRulesFor(p: ProxyConfig, allowDirectFallback = false): string {
    const scheme = p.scheme ?? 'http';
    const base =
        scheme === 'http'
            ? `${p.host}:${p.port}`
            : `${scheme}://${p.host}:${p.port}`;
    return allowDirectFallback ? `${base},direct` : base;
}

/**
 * Fail-closed proxy config for a cell whose proxy was SPECIFIED but won't parse.
 * Route every request through a guaranteed-dead proxy (a closed loopback port).
 * proxyBypassRules `<-loopback>` is Chromium syntax for "remove loopback from the
 * default bypass list" — without it, localhost requests bypass the dead proxy and
 * reach the network directly. With it, EVERY request fails rather than silently
 * falling back to DIRECT and egressing on the real IP. The cell loads nothing and
 * never verifies. (An empty proxy line is the separate, deliberate "direct" case
 * and is left untouched — it gets a passive warning.)
 */
export const FAILCLOSED_PROXY = {
    proxyRules: 'http://127.0.0.1:1',
    proxyBypassRules: '<-loopback>',
} as const;
