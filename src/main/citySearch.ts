/**
 * Worldwide city search (hybrid) — the main-process backend for the Location
 * picker's "any city on Earth" combobox.
 *
 *  • Offline (default): a bundled dataset (src/main/data/cities.json, built from
 *    the `city-timezones` package by scripts/build-cities.mjs) with name/country/
 *    province/lat/lng/IANA-timezone/population. Searched locally — no network, so
 *    typed queries never leave the machine (fits Panoptly's no-phone-home posture).
 *  • Online (opt-in, off by default): when `cityGeocoderEnabled` is set, thin
 *    offline results are augmented via a geocoder (default OSM Nominatim). This
 *    sends the query to a third party — deliberately opt-in.
 *
 * The dataset is parsed + indexed lazily on the first search so it costs nothing
 * at startup.
 */

import rawCities from './data/cities.json';
import {localeForCountry} from '../shared/countryLocale';
import {log} from './log';
import type {CityHit} from '../shared/types/emulation';

// [name, asciiName, iso2, province, lat, lng, timezone, population]
type CityTuple = [string, string, string, string, number, number, string, number];
const CITIES = rawCities as unknown as CityTuple[];

const stripAccents = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const norm = (s: string): string => stripAccents(s.trim().toLowerCase());

interface IndexEntry {name: string; ascii: string; t: CityTuple}
let INDEX: IndexEntry[] | null = null;
function index(): IndexEntry[] {
    if (!INDEX) INDEX = CITIES.map((t) => ({name: norm(t[0]), ascii: norm(t[1]), t}));
    return INDEX;
}

function toHit(t: CityTuple): CityHit {
    return {name: t[0], country: t[2], admin1: t[3] || undefined, lat: t[4], lng: t[5], timezone: t[6]};
}

/** Offline search: exact > prefix > substring, then population desc. */
export function searchCities(query: string, limit = 20): CityHit[] {
    const q = norm(query);
    if (!q) return [];
    const scored: {s: number; t: CityTuple}[] = [];
    for (const e of index()) {
        let s = -1;
        if (e.name === q || e.ascii === q) s = 0;
        else if (e.name.startsWith(q) || e.ascii.startsWith(q)) s = 1;
        else if (e.name.includes(q) || e.ascii.includes(q)) s = 2;
        if (s >= 0) scored.push({s, t: e.t});
    }
    // CITIES is population-sorted; break score ties by population.
    scored.sort((a, b) => a.s - b.s || b.t[7] - a.t[7]);
    return scored.slice(0, limit).map(({t}) => toHit(t));
}

/** The IANA timezone of the bundled city nearest to a coordinate — used to give
 *  an online geocoder hit (which carries no timezone) a reasonable clock. */
export function nearestTimezone(lat: number, lng: number): string | null {
    let best: string | null = null;
    let bestD = Infinity;
    for (const t of CITIES) {
        const dLat = t[4] - lat;
        const dLng = t[5] - lng;
        const d = dLat * dLat + dLng * dLng; // squared euclidean is fine for nearest
        if (d < bestD) { bestD = d; best = t[6]; }
    }
    return best;
}

interface NominatimHit {
    lat: string; lon: string; display_name?: string;
    address?: {country_code?: string; state?: string; city?: string; town?: string; village?: string};
}

/** Opt-in online geocoder (OSM Nominatim shape). Best-effort: any failure (network
 *  blocked, rate-limited, bad JSON) resolves to [] so search still returns the
 *  offline results. */
async function geocodeOnline(query: string, url: string, limit: number): Promise<CityHit[]> {
    try {
        const u = new URL(url);
        u.searchParams.set('q', query);
        u.searchParams.set('format', 'jsonv2');
        u.searchParams.set('addressdetails', '1');
        u.searchParams.set('limit', String(limit));
        const res = await fetch(u.toString(), {
            headers: {'User-Agent': 'Panoptly/1.0 (city search)', Accept: 'application/json'},
        });
        if (!res.ok) return [];
        const rows = (await res.json()) as NominatimHit[];
        if (!Array.isArray(rows)) return [];
        return rows.map((r) => {
            const lat = Number(r.lat);
            const lng = Number(r.lon);
            const a = r.address ?? {};
            const name = a.city || a.town || a.village || (r.display_name?.split(',')[0] ?? query);
            return {
                name,
                country: (a.country_code ?? '').toUpperCase(),
                admin1: a.state,
                lat,
                lng,
                timezone: Number.isFinite(lat) && Number.isFinite(lng) ? (nearestTimezone(lat, lng) ?? '') : '',
                online: true,
            } as CityHit;
        }).filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng));
    } catch (err) {
        log.warn('city.geocode', 'online geocoder failed', {err: String(err)});
        return [];
    }
}

/** Full search: offline first; when the geocoder is enabled and offline results
 *  are thin, augment with online hits (deduped by name+country). */
export async function searchCitiesHybrid(
    query: string,
    limit: number,
    geocoder: {enabled: boolean; url: string},
): Promise<CityHit[]> {
    const offline = searchCities(query, limit);
    if (!geocoder.enabled || offline.length >= limit || query.trim().length < 3) return offline;
    const online = await geocodeOnline(query, geocoder.url, limit - offline.length);
    const seen = new Set(offline.map((h) => `${h.name.toLowerCase()}|${h.country}`));
    for (const h of online) {
        const key = `${h.name.toLowerCase()}|${h.country}`;
        if (!seen.has(key)) { seen.add(key); offline.push(h); }
    }
    return offline.slice(0, limit);
}

/** Derive a default locale for a city hit from its country (language axis default). */
export function localeForCity(hit: CityHit): string | null {
    return localeForCountry(hit.country);
}
