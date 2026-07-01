// ISO-3166 alpha-2 country code → a primary BCP-47 locale, used to derive a
// sensible default browser language for an arbitrary city picked from the
// worldwide search (the offline dataset carries a country but no locale). This is
// only a DEFAULT — the language axis is independent and user-overridable, so a
// country with several languages just gets its most common one here.

const COUNTRY_LOCALE: Record<string, string> = {
  AE: 'ar-AE', AR: 'es-AR', AT: 'de-AT', AU: 'en-AU', BD: 'bn-BD', BE: 'nl-BE',
  BG: 'bg-BG', BH: 'ar-BH', BO: 'es-BO', BR: 'pt-BR', CA: 'en-CA', CH: 'de-CH',
  CL: 'es-CL', CN: 'zh-CN', CO: 'es-CO', CR: 'es-CR', CZ: 'cs-CZ', DE: 'de-DE',
  DK: 'da-DK', DO: 'es-DO', DZ: 'ar-DZ', EC: 'es-EC', EE: 'et-EE', EG: 'ar-EG',
  ES: 'es-ES', FI: 'fi-FI', FR: 'fr-FR', GB: 'en-GB', GR: 'el-GR', GT: 'es-GT',
  HK: 'zh-HK', HN: 'es-HN', HR: 'hr-HR', HU: 'hu-HU', ID: 'id-ID', IE: 'en-IE',
  IL: 'he-IL', IN: 'en-IN', IQ: 'ar-IQ', IR: 'fa-IR', IS: 'is-IS', IT: 'it-IT',
  JO: 'ar-JO', JP: 'ja-JP', KE: 'sw-KE', KR: 'ko-KR', KW: 'ar-KW', KZ: 'kk-KZ',
  LB: 'ar-LB', LK: 'si-LK', LT: 'lt-LT', LU: 'fr-LU', LV: 'lv-LV', MA: 'ar-MA',
  MX: 'es-MX', MY: 'ms-MY', NG: 'en-NG', NL: 'nl-NL', NO: 'nb-NO', NZ: 'en-NZ',
  OM: 'ar-OM', PA: 'es-PA', PE: 'es-PE', PH: 'en-PH', PK: 'ur-PK', PL: 'pl-PL',
  PT: 'pt-PT', PY: 'es-PY', QA: 'ar-QA', RO: 'ro-RO', RS: 'sr-RS', RU: 'ru-RU',
  SA: 'ar-SA', SE: 'sv-SE', SG: 'en-SG', SI: 'sl-SI', SK: 'sk-SK', TH: 'th-TH',
  TN: 'ar-TN', TR: 'tr-TR', TW: 'zh-TW', UA: 'uk-UA', US: 'en-US', UY: 'es-UY',
  VE: 'es-VE', VN: 'vi-VN', ZA: 'en-ZA',
}

/** A primary BCP-47 locale for a country code, or null when unknown. */
export function localeForCountry(iso2: string | null | undefined): string | null {
  if (!iso2) return null
  return COUNTRY_LOCALE[iso2.toUpperCase()] ?? null
}
