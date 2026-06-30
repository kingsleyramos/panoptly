// Location overrides — a small built-in set of cities the user can pick to
// make every cell "appear" somewhere else: the browser Geolocation API is
// spoofed to the city's lat/long and the Accept-Language header is set to a
// matching locale. NOTE: this overrides the *browser* location signal only —
// IP-based geolocation still follows each cell's proxy exit IP.

export interface Location {
  /** Stable id used for persistence + IPC. */
  id: string
  /** Human label shown in the picker. */
  label: string
  lat: number
  lng: number
  /** BCP-47 language tag sent as Accept-Language / navigator.language. */
  locale: string
  /** IANA timezone (e.g. "Asia/Tokyo"). Applied to the cell's JS clock via CDP so
   *  Intl.DateTimeFormat / Date report a zone consistent with the spoofed location —
   *  anti-fraud scripts cross-check IP geolocation against the browser timezone, so
   *  a Tokyo proxy reporting America/New_York is a textbook "this is proxied" flag (H-4). */
  timezone: string
}

// Curated major cities across regions. Kept intentionally small; geocoding an
// arbitrary "city, state, country" is a future enhancement (needs a geocoder).
export const LOCATIONS: Location[] = [
  { id: 'us-ny', label: 'New York, USA', lat: 40.7128, lng: -74.006, locale: 'en-US', timezone: 'America/New_York' },
  { id: 'us-la', label: 'Los Angeles, USA', lat: 34.0522, lng: -118.2437, locale: 'en-US', timezone: 'America/Los_Angeles' },
  { id: 'us-chi', label: 'Chicago, USA', lat: 41.8781, lng: -87.6298, locale: 'en-US', timezone: 'America/Chicago' },
  { id: 'ca-tor', label: 'Toronto, Canada', lat: 43.6532, lng: -79.3832, locale: 'en-CA', timezone: 'America/Toronto' },
  { id: 'uk-lon', label: 'London, UK', lat: 51.5074, lng: -0.1278, locale: 'en-GB', timezone: 'Europe/London' },
  { id: 'fr-par', label: 'Paris, France', lat: 48.8566, lng: 2.3522, locale: 'fr-FR', timezone: 'Europe/Paris' },
  { id: 'de-ber', label: 'Berlin, Germany', lat: 52.52, lng: 13.405, locale: 'de-DE', timezone: 'Europe/Berlin' },
  { id: 'de-fra', label: 'Frankfurt, Germany', lat: 50.1109, lng: 8.6821, locale: 'de-DE', timezone: 'Europe/Berlin' },
  { id: 'es-mad', label: 'Madrid, Spain', lat: 40.4168, lng: -3.7038, locale: 'es-ES', timezone: 'Europe/Madrid' },
  { id: 'it-mil', label: 'Milan, Italy', lat: 45.4642, lng: 9.19, locale: 'it-IT', timezone: 'Europe/Rome' },
  { id: 'nl-ams', label: 'Amsterdam, Netherlands', lat: 52.3676, lng: 4.9041, locale: 'nl-NL', timezone: 'Europe/Amsterdam' },
  { id: 'se-sto', label: 'Stockholm, Sweden', lat: 59.3293, lng: 18.0686, locale: 'sv-SE', timezone: 'Europe/Stockholm' },
  { id: 'tr-ist', label: 'Istanbul, Türkiye', lat: 41.0082, lng: 28.9784, locale: 'tr-TR', timezone: 'Europe/Istanbul' },
  { id: 'ru-mos', label: 'Moscow, Russia', lat: 55.7558, lng: 37.6173, locale: 'ru-RU', timezone: 'Europe/Moscow' },
  { id: 'ae-dxb', label: 'Dubai, UAE', lat: 25.2048, lng: 55.2708, locale: 'ar-AE', timezone: 'Asia/Dubai' },
  { id: 'in-mum', label: 'Mumbai, India', lat: 19.076, lng: 72.8777, locale: 'en-IN', timezone: 'Asia/Kolkata' },
  { id: 'sg-sin', label: 'Singapore', lat: 1.3521, lng: 103.8198, locale: 'en-SG', timezone: 'Asia/Singapore' },
  { id: 'hk-hkg', label: 'Hong Kong', lat: 22.3193, lng: 114.1694, locale: 'zh-HK', timezone: 'Asia/Hong_Kong' },
  { id: 'jp-tyo', label: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503, locale: 'ja-JP', timezone: 'Asia/Tokyo' },
  { id: 'kr-sel', label: 'Seoul, South Korea', lat: 37.5665, lng: 126.978, locale: 'ko-KR', timezone: 'Asia/Seoul' },
  { id: 'au-syd', label: 'Sydney, Australia', lat: -33.8688, lng: 151.2093, locale: 'en-AU', timezone: 'Australia/Sydney' },
  { id: 'br-sao', label: 'São Paulo, Brazil', lat: -23.5505, lng: -46.6333, locale: 'pt-BR', timezone: 'America/Sao_Paulo' },
  { id: 'mx-mex', label: 'Mexico City, Mexico', lat: 19.4326, lng: -99.1332, locale: 'es-MX', timezone: 'America/Mexico_City' },
  { id: 'za-jnb', label: 'Johannesburg, South Africa', lat: -26.2041, lng: 28.0473, locale: 'en-ZA', timezone: 'Africa/Johannesburg' },
]

export function findLocation(id: string | null | undefined): Location | null {
  if (!id) return null
  return LOCATIONS.find((l) => l.id === id) ?? null
}

/** A location's ISO country code, derived from its locale (e.g. 'ja-JP' → 'JP'). */
export function locationCountry(loc: Location): string {
  return (loc.locale.split('-')[1] ?? '').toUpperCase()
}

/**
 * M-13: pick a built-in location whose country matches a proxy's exit country code,
 * so a cell can AUTO-spoof an identity consistent with its own proxy (a JP proxy →
 * Tokyo geo/locale/timezone) instead of all cells sharing one global location. Falls
 * back to null when no built-in city covers that country (then no spoof is applied).
 */
export function locationForCountry(countryCode: string | null | undefined): Location | null {
  const cc = (countryCode ?? '').toUpperCase()
  if (!/^[A-Z]{2}$/.test(cc)) return null
  return LOCATIONS.find((l) => locationCountry(l) === cc) ?? null
}

/**
 * Build the in-page script that spoofs `navigator.geolocation` to a fixed
 * position. Injected on every navigation (page context resets per-load). Pure so
 * the produced source can be asserted in tests. Coordinates are embedded as
 * finite numbers (never user free-text) so there's no injection surface.
 */
export function buildGeoInjection(lat: number, lng: number): string {
  const safeLat = Number(lat)
  const safeLng = Number(lng)
  return `(() => {
  if (!navigator.geolocation) return;
  const pos = { coords: { latitude: ${safeLat}, longitude: ${safeLng}, accuracy: 60, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() };
  const ok = (cb) => { try { cb && cb(pos); } catch (e) {} };
  navigator.geolocation.getCurrentPosition = (s) => ok(s);
  navigator.geolocation.watchPosition = (s) => { ok(s); return 0; };
})();`
}

/**
 * Build the document-start script that overrides `navigator.language` /
 * `navigator.languages` to the location's locale (M-4). The header `Accept-Language`
 * is spoofed elsewhere; without this the JS-readable locale still reports the host's,
 * a detectable contradiction. Run at document-start (via CDP
 * addScriptToEvaluateOnNewDocument) so it lands before page scripts read it. The
 * locale is validated to a BCP-47-ish shape so there's no injection surface.
 */
export function buildLanguageInjection(locale: string): string {
  const safe = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(locale) ? locale : 'en-US'
  const base = JSON.stringify(safe)
  const primary = JSON.stringify(safe.split('-')[0])
  return `(() => {
  try {
    const langs = Object.freeze([${base}, ${primary}]);
    Object.defineProperty(Navigator.prototype, 'language', { get: () => ${base}, configurable: true });
    Object.defineProperty(Navigator.prototype, 'languages', { get: () => langs, configurable: true });
  } catch (e) {}
})();`
}
