// Build the bundled worldwide-city dataset for the offline city search.
//
// Source: the `city-timezones` npm package (simplemaps worldcities data —
// city + ISO-3166 country + province + lat/lng + IANA timezone + population).
// This trims it to a compact tuple array committed at src/main/data/cities.json:
//   [name, asciiName, iso2, province, lat, lng, timezone, population]
// Rounding coords to 4 decimals (~11 m) keeps the file small. Sorted by
// population desc so search ranking + "top N" naturally favour bigger cities.
//
// Re-run after bumping city-timezones:  node scripts/build-cities.mjs
// To swap in the fuller GeoNames cities15000 set later, adapt the read below.

import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { cityMapping } = require('city-timezones')

const round = (n) => Math.round(n * 1e4) / 1e4

const rows = cityMapping
  .filter((c) => c && c.city && Number.isFinite(c.lat) && Number.isFinite(c.lng) && c.timezone && c.iso2)
  .map((c) => [
    c.city,
    c.city_ascii || c.city,
    String(c.iso2).toUpperCase(),
    c.province || '',
    round(c.lat),
    round(c.lng),
    c.timezone,
    Math.round(c.pop || 0),
  ])
  .sort((a, b) => b[7] - a[7])

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'main', 'data')
mkdirSync(outDir, { recursive: true })
const outFile = join(outDir, 'cities.json')
writeFileSync(outFile, JSON.stringify(rows))

console.log(`Wrote ${rows.length} cities → ${outFile} (${(JSON.stringify(rows).length / 1024).toFixed(0)} KB)`)
