/**
 * Client-hint alignment for emulated devices (M-3).
 *
 * Emulating a device overrides the UA *string* — but modern Chromium ALSO exposes
 * the device via "client hints": the `Sec-CH-UA*` request headers and the
 * JS-readable `navigator.userAgentData`. Left untouched they keep reporting the real
 * platform, so a mobile UA with desktop-Windows hints is an obvious "this is faked"
 * contradiction. This module produces the page-side override that makes
 * `navigator.userAgentData` agree with the emulated device; the request-header side
 * is aligned separately (see alignClientHintHeaders in main).
 *
 * The emulated **mobile** device is an iPhone running **Safari**, and real Safari
 * exposes NO `navigator.userAgentData` and sends NO `Sec-CH-UA*` at all — so the
 * honest disguise is to present NONE, not a fabricated set (a Safari with Chromium
 * hints is itself a tell). The emulated **desktop** device is Chrome-on-Windows,
 * which genuinely does carry hints, so those are set to match.
 *
 * Pure (no Electron) so the emitted source is unit-testable.
 */

export type ClientHintMode = 'mobile' | 'desktop' | 'off'

// Desktop = the DESKTOP_UA: Chrome 120 on Windows. Low-entropy brands (always sent)
// + the high-entropy values getHighEntropyValues() resolves.
const LOW_BRANDS = '[{"brand":"Not_A Brand","version":"8"},{"brand":"Chromium","version":"120"},{"brand":"Google Chrome","version":"120"}]'
const FULL_BRANDS = '[{"brand":"Not_A Brand","version":"8.0.0.0"},{"brand":"Chromium","version":"120.0.0.0"},{"brand":"Google Chrome","version":"120.0.0.0"}]'

/**
 * Build the document/page script that overrides `navigator.userAgentData` to match
 * the emulated device. `off` → no override (keep the real value). `mobile` → present
 * `undefined` (Safari has none). `desktop` → a Chrome-on-Windows NavigatorUAData.
 */
export function buildClientHintsInjection(mode: ClientHintMode): string {
  if (mode === 'off') return ''
  if (mode === 'mobile') {
    return `(() => { try { Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined, configurable: true }); } catch (e) {} })();`
  }
  // desktop
  return `(() => {
  try {
    const low = ${LOW_BRANDS};
    const full = ${FULL_BRANDS};
    const high = { architecture: "x86", bitness: "64", brands: low, fullVersionList: full, mobile: false, model: "", platform: "Windows", platformVersion: "15.0.0", uaFullVersion: "120.0.0.0", wow64: false };
    const data = {
      brands: low,
      mobile: false,
      platform: "Windows",
      getHighEntropyValues: (hints) => Promise.resolve((() => {
        const out = { brands: low, mobile: false, platform: "Windows" };
        (hints || []).forEach((h) => { if (h in high) out[h] = high[h]; });
        return out;
      })()),
      toJSON: () => ({ brands: low, mobile: false, platform: "Windows" }),
    };
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => data, configurable: true });
  } catch (e) {}
})();`
}

/** Header keys (lowercase) the high-entropy client hints use — dropped/aligned so
 *  they can't contradict the emulated UA (M-3). */
export const CLIENT_HINT_HEADERS = [
  'sec-ch-ua',
  'sec-ch-ua-mobile',
  'sec-ch-ua-platform',
  'sec-ch-ua-platform-version',
  'sec-ch-ua-arch',
  'sec-ch-ua-bitness',
  'sec-ch-ua-model',
  'sec-ch-ua-full-version',
  'sec-ch-ua-full-version-list',
  'sec-ch-ua-wow64',
] as const

/**
 * Align the `Sec-CH-UA*` request headers with the emulated device (M-3). Mutates
 * `headers` in place. Mobile (Safari) → strip them all (Safari sends none). Desktop
 * (Chrome/Windows) → pin platform + mobile to match and drop the high-entropy hints
 * the real machine would otherwise reveal. Off → leave the real hints.
 */
export function alignClientHintHeaders(headers: Record<string, string>, mode: ClientHintMode): void {
  if (mode === 'off') return
  const keyFor = (lower: string): string | undefined =>
    Object.keys(headers).find((k) => k.toLowerCase() === lower)
  if (mode === 'mobile') {
    for (const name of CLIENT_HINT_HEADERS) {
      const k = keyFor(name)
      if (k) delete headers[k]
    }
    return
  }
  // desktop: keep the low-entropy hints aligned to Windows Chrome, drop high-entropy.
  const set = (lower: string, value: string): void => {
    headers[keyFor(lower) ?? lower] = value
  }
  if (keyFor('sec-ch-ua-platform')) set('sec-ch-ua-platform', '"Windows"')
  if (keyFor('sec-ch-ua-mobile')) set('sec-ch-ua-mobile', '?0')
  for (const name of ['sec-ch-ua-platform-version', 'sec-ch-ua-arch', 'sec-ch-ua-bitness', 'sec-ch-ua-model', 'sec-ch-ua-full-version', 'sec-ch-ua-full-version-list', 'sec-ch-ua-wow64']) {
    const k = keyFor(name)
    if (k) delete headers[k]
  }
}
