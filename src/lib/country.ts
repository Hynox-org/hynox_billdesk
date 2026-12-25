export interface Country {
  code: string;               // ISO 3166-1 alpha-2 e.g. 'IN', 'US'
  name: string;               // Full name e.g. 'India'
  dialCode: string;           // Phone prefix e.g. '+91'
  currency: string;           // Display currency symbol e.g. '₹'
  currencyCode: string;       // ISO 4217 code e.g. 'INR'
  pdfCurrency: string;        // WinAnsi-safe label for standard PDF fonts e.g. 'Rs.'
  nationalLengths: number[];  // Valid national significant number lengths (excluding trunk 0 & dial code)
  stripTrunkZero?: boolean;   // Strip leading domestic trunk '0' when normalizing (default true; false for IT)
}

export const COUNTRIES: Country[] = [
  { code: 'IN', name: 'India', dialCode: '+91', currency: '₹', currencyCode: 'INR', pdfCurrency: 'Rs.', nationalLengths: [10] },
  { code: 'US', name: 'United States', dialCode: '+1', currency: '$', currencyCode: 'USD', pdfCurrency: '$', nationalLengths: [10] },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', currency: '£', currencyCode: 'GBP', pdfCurrency: '£', nationalLengths: [9, 10] },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', currency: 'AED', currencyCode: 'AED', pdfCurrency: 'AED', nationalLengths: [8, 9] },
  { code: 'CA', name: 'Canada', dialCode: '+1', currency: 'CA$', currencyCode: 'CAD', pdfCurrency: 'CA$', nationalLengths: [10] },
  { code: 'AU', name: 'Australia', dialCode: '+61', currency: 'A$', currencyCode: 'AUD', pdfCurrency: 'A$', nationalLengths: [9] },
  { code: 'SG', name: 'Singapore', dialCode: '+65', currency: 'S$', currencyCode: 'SGD', pdfCurrency: 'S$', nationalLengths: [8] },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', currency: 'SAR', currencyCode: 'SAR', pdfCurrency: 'SAR', nationalLengths: [9] },
  { code: 'QA', name: 'Qatar', dialCode: '+974', currency: 'QAR', currencyCode: 'QAR', pdfCurrency: 'QAR', nationalLengths: [8] },
  { code: 'KW', name: 'Kuwait', dialCode: '+965', currency: 'KWD', currencyCode: 'KWD', pdfCurrency: 'KWD', nationalLengths: [8] },
  { code: 'OM', name: 'Oman', dialCode: '+968', currency: 'OMR', currencyCode: 'OMR', pdfCurrency: 'OMR', nationalLengths: [8] },
  { code: 'BH', name: 'Bahrain', dialCode: '+973', currency: 'BHD', currencyCode: 'BHD', pdfCurrency: 'BHD', nationalLengths: [8] },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', currency: 'RM', currencyCode: 'MYR', pdfCurrency: 'RM', nationalLengths: [8, 9, 10] },
  { code: 'ID', name: 'Indonesia', dialCode: '+62', currency: 'Rp', currencyCode: 'IDR', pdfCurrency: 'Rp', nationalLengths: [9, 10, 11, 12] },
  { code: 'PH', name: 'Philippines', dialCode: '+63', currency: '₱', currencyCode: 'PHP', pdfCurrency: 'PHP', nationalLengths: [9, 10] },
  { code: 'TH', name: 'Thailand', dialCode: '+66', currency: '฿', currencyCode: 'THB', pdfCurrency: 'THB', nationalLengths: [8, 9] },
  { code: 'VN', name: 'Vietnam', dialCode: '+84', currency: '₫', currencyCode: 'VND', pdfCurrency: 'VND', nationalLengths: [9, 10] },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', currency: 'PKR', currencyCode: 'PKR', pdfCurrency: 'PKR', nationalLengths: [10] },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', currency: '৳', currencyCode: 'BDT', pdfCurrency: 'BDT', nationalLengths: [9, 10] },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', currency: 'LKR', currencyCode: 'LKR', pdfCurrency: 'LKR', nationalLengths: [9] },
  { code: 'NP', name: 'Nepal', dialCode: '+977', currency: 'NPR', currencyCode: 'NPR', pdfCurrency: 'NPR', nationalLengths: [8, 10] },
  { code: 'BT', name: 'Bhutan', dialCode: '+975', currency: 'Nu.', currencyCode: 'BTN', pdfCurrency: 'Nu.', nationalLengths: [7, 8] },
  { code: 'DE', name: 'Germany', dialCode: '+49', currency: '€', currencyCode: 'EUR', pdfCurrency: 'EUR', nationalLengths: [6, 7, 8, 9, 10, 11] },
  { code: 'FR', name: 'France', dialCode: '+33', currency: '€', currencyCode: 'EUR', pdfCurrency: 'EUR', nationalLengths: [9] },
  { code: 'IT', name: 'Italy', dialCode: '+39', currency: '€', currencyCode: 'EUR', pdfCurrency: 'EUR', nationalLengths: [9, 10, 11], stripTrunkZero: false },
  { code: 'ES', name: 'Spain', dialCode: '+34', currency: '€', currencyCode: 'EUR', pdfCurrency: 'EUR', nationalLengths: [9] },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', currency: '€', currencyCode: 'EUR', pdfCurrency: 'EUR', nationalLengths: [9] },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', currency: 'CHF', currencyCode: 'CHF', pdfCurrency: 'CHF', nationalLengths: [9] },
  { code: 'IE', name: 'Ireland', dialCode: '+353', currency: '€', currencyCode: 'EUR', pdfCurrency: 'EUR', nationalLengths: [7, 8, 9] },
  { code: 'SE', name: 'Sweden', dialCode: '+46', currency: 'kr', currencyCode: 'SEK', pdfCurrency: 'SEK', nationalLengths: [7, 8, 9, 10] },
  { code: 'NO', name: 'Norway', dialCode: '+47', currency: 'kr', currencyCode: 'NOK', pdfCurrency: 'NOK', nationalLengths: [8] },
  { code: 'DK', name: 'Denmark', dialCode: '+45', currency: 'kr', currencyCode: 'DKK', pdfCurrency: 'DKK', nationalLengths: [8] },
  { code: 'PL', name: 'Poland', dialCode: '+48', currency: 'zł', currencyCode: 'PLN', pdfCurrency: 'PLN', nationalLengths: [9] },
  { code: 'TR', name: 'Turkey', dialCode: '+90', currency: '₺', currencyCode: 'TRY', pdfCurrency: 'TRY', nationalLengths: [10] },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', currency: 'R', currencyCode: 'ZAR', pdfCurrency: 'R', nationalLengths: [9] },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', currency: '₦', currencyCode: 'NGN', pdfCurrency: 'NGN', nationalLengths: [10] },
  { code: 'KE', name: 'Kenya', dialCode: '+254', currency: 'KSh', currencyCode: 'KES', pdfCurrency: 'KSh', nationalLengths: [9] },
  { code: 'EG', name: 'Egypt', dialCode: '+20', currency: 'E£', currencyCode: 'EGP', pdfCurrency: 'EGP', nationalLengths: [9, 10] },
  { code: 'BR', name: 'Brazil', dialCode: '+55', currency: 'R$', currencyCode: 'BRL', pdfCurrency: 'R$', nationalLengths: [10, 11] },
  { code: 'MX', name: 'Mexico', dialCode: '+52', currency: 'MX$', currencyCode: 'MXN', pdfCurrency: 'MX$', nationalLengths: [10] },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', currency: 'NZ$', currencyCode: 'NZD', pdfCurrency: 'NZ$', nationalLengths: [8, 9, 10] },
  { code: 'JP', name: 'Japan', dialCode: '+81', currency: '¥', currencyCode: 'JPY', pdfCurrency: 'JPY', nationalLengths: [9, 10] },
  { code: 'KR', name: 'South Korea', dialCode: '+82', currency: '₩', currencyCode: 'KRW', pdfCurrency: 'KRW', nationalLengths: [9, 10] },
];

export const DEFAULT_COUNTRY: Country = COUNTRIES[0]; // India (+91, ₹, INR)
export const DEFAULT_CURRENCY: string = DEFAULT_COUNTRY.currency;
export const DEFAULT_CURRENCY_CODE: string = DEFAULT_COUNTRY.currencyCode;
export const DEFAULT_DIAL_CODE: string = DEFAULT_COUNTRY.dialCode;

const LEGACY_CURRENCY_TO_CODE: Record<string, string> = {
  '₨': 'PKR',
};

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'Europe/London': 'GB',
  'Asia/Dubai': 'AE',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Montreal': 'CA',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU',
  'Asia/Singapore': 'SG',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Muscat': 'OM',
  'Asia/Bahrain': 'BH',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',
  'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Asia/Colombo': 'LK',
  'Asia/Kathmandu': 'NP',
  'Asia/Thimphu': 'BT',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Rome': 'IT',
  'Europe/Madrid': 'ES',
  'Europe/Amsterdam': 'NL',
  'Europe/Zurich': 'CH',
  'Europe/Dublin': 'IE',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Warsaw': 'PL',
  'Europe/Istanbul': 'TR',
  'Africa/Johannesburg': 'ZA',
  'Africa/Lagos': 'NG',
  'Africa/Nairobi': 'KE',
  'Africa/Cairo': 'EG',
  'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
  'Pacific/Auckland': 'NZ',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
};

/**
 * Returns only the digits of a country's dial code (e.g. 'IN' / '+91' -> '91').
 */
export function getDialDigits(countryOrDialCode?: Country | string | null): string {
  if (!countryOrDialCode) return DEFAULT_COUNTRY.dialCode.replace(/\D/g, '');
  if (typeof countryOrDialCode !== 'string') {
    return countryOrDialCode.dialCode.replace(/\D/g, '');
  }
  const trimmed = countryOrDialCode.trim();
  const byIso = COUNTRIES.find((c) => c.code === trimmed.toUpperCase());
  if (byIso) return byIso.dialCode.replace(/\D/g, '');
  const digits = trimmed.replace(/\D/g, '');
  return digits || DEFAULT_COUNTRY.dialCode.replace(/\D/g, '');
}

/**
 * Look up a Country by ISO 2-letter code, falling back to DEFAULT_COUNTRY (India).
 */
export function getCountryByCode(code?: string | null): Country {
  if (!code) return DEFAULT_COUNTRY;
  const upper = code.toUpperCase().trim();
  return COUNTRIES.find((c) => c.code === upper) || DEFAULT_COUNTRY;
}

/**
 * Look up a Country by dial code (e.g. '+91' or '91').
 * Returns undefined if no country matches.
 */
export function getCountryByDialCode(dialCode?: string | null): Country | undefined {
  if (!dialCode) return undefined;
  const digits = dialCode.replace(/\D/g, '');
  if (!digits) return undefined;
  return COUNTRIES.find((c) => c.dialCode.replace(/\D/g, '') === digits);
}

/**
 * Look up a Country by display currency symbol or ISO 4217 currency code.
 * Returns undefined if no country matches.
 */
export function getCountryByCurrency(currencyOrCode?: string | null): Country | undefined {
  if (!currencyOrCode) return undefined;
  const clean = currencyOrCode.trim();
  if (!clean) return undefined;
  const legacyIso = LEGACY_CURRENCY_TO_CODE[clean];
  const upper = (legacyIso || clean).toUpperCase();
  return (
    COUNTRIES.find((c) => c.currency === clean) ||
    COUNTRIES.find((c) => c.currencyCode.toUpperCase() === upper)
  );
}

/**
 * Canonical resolver that accepts either a raw string (ISO code, country name,
 * dial code, or currency) or a tenant/order descriptor object.
 * Priority: country (code/name) -> countryCode (dial digits) -> currency -> DEFAULT_COUNTRY.
 */
export function resolveCountry(
  input?:
    | Country
    | string
    | {
        country?: string | null;
        countryCode?: string | null;
        country_code?: string | null;
        currency?: string | null;
      }
    | null
): Country {
  if (!input) return DEFAULT_COUNTRY;

  if (typeof input === 'string') {
    const clean = input.trim();
    if (!clean) return DEFAULT_COUNTRY;
    const upper = clean.toUpperCase();
    const byCode = COUNTRIES.find((c) => c.code === upper);
    if (byCode) return byCode;
    const byName = COUNTRIES.find((c) => c.name.toLowerCase() === clean.toLowerCase());
    if (byName) return byName;
    const byDial = getCountryByDialCode(clean);
    if (byDial) return byDial;
    const byCurrency = getCountryByCurrency(clean);
    if (byCurrency) return byCurrency;
    return DEFAULT_COUNTRY;
  }

  if ('dialCode' in input && 'currencyCode' in input) {
    return input;
  }

  if (input.country && input.country.trim()) {
    const raw = input.country.trim();
    const byCode = COUNTRIES.find((c) => c.code === raw.toUpperCase());
    if (byCode) return byCode;
    const byName = COUNTRIES.find((c) => c.name.toLowerCase() === raw.toLowerCase());
    if (byName) return byName;
  }

  const dial = input.countryCode ?? input.country_code;
  if (dial && dial.trim()) {
    const byDial = getCountryByDialCode(dial);
    if (byDial) return byDial;
  }

  if (input.currency && input.currency.trim()) {
    const byCurrency = getCountryByCurrency(input.currency);
    if (byCurrency) return byCurrency;
  }

  return DEFAULT_COUNTRY;
}

function stripDomesticTrunkZero(digits: string, country: Country): string {
  if (country.stripTrunkZero === false) return digits;
  return digits.replace(/^0+/, '');
}

/**
 * Strips the leading country dial code from a raw phone input/stored number
 * using per-country nationalLengths so short-number countries (SG, DK, NO, BT)
 * are handled accurately without stripping valid local prefixes.
 * Set `{ stripTrunk: true }` on submit/normalization to also drop domestic trunk '0'.
 */
export function stripDialCode(
  phone: string | null | undefined,
  countryOrDialCode?: Country | string | null,
  options?: { stripTrunk?: boolean }
): string {
  if (!phone) return '';
  const raw = String(phone).trim();
  const hasPlus = raw.startsWith('+');
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  const hasIntlPrefix = hasPlus || (digits.startsWith('00') && digits.length > 4);
  if (!hasPlus && digits.startsWith('00') && digits.length > 4) {
    digits = digits.slice(2);
  }

  const country = resolveCountry(countryOrDialCode);
  const dialDigits = getDialDigits(country);

  if (dialDigits && digits.startsWith(dialDigits) && digits.length > dialDigits.length) {
    const afterDial = digits.slice(dialDigits.length);
    const afterDialNoZero = stripDomesticTrunkZero(afterDial, country);
    const isExactPrefixed =
      country.nationalLengths.includes(afterDial.length) &&
      !country.nationalLengths.includes(digits.length);
    const isExactPrefixedWithZero =
      country.stripTrunkZero !== false &&
      afterDial.startsWith('0') &&
      country.nationalLengths.includes(afterDialNoZero.length) &&
      !country.nationalLengths.includes(digits.length);

    if (hasIntlPrefix || isExactPrefixed || isExactPrefixedWithZero) {
      digits = options?.stripTrunk ? afterDialNoZero : afterDial;
    }
  }

  if (options?.stripTrunk) {
    digits = stripDomesticTrunkZero(digits, country);
  }

  return digits;
}

/**
 * Validates a subscriber phone number against the country's nationalLengths.
 */
export function validateNationalPhone(
  phone: string | null | undefined,
  countryOrDialCode?: Country | string | null
): {
  valid: boolean;
  subscriber: string;
  minLen: number;
  maxLen: number;
  expectedLabel: string;
} {
  const country = resolveCountry(countryOrDialCode);
  const subscriber = stripDialCode(phone, country, { stripTrunk: true });
  const minLen = Math.min(...country.nationalLengths);
  const maxLen = Math.max(...country.nationalLengths);
  const expectedLabel = minLen === maxLen ? `${minLen}` : `${minLen}-${maxLen}`;
  return {
    valid: country.nationalLengths.includes(subscriber.length),
    subscriber,
    minLen,
    maxLen,
    expectedLabel,
  };
}

/**
 * Combines a country dial code with a subscriber phone number into clean E.164 digits
 * (no '+', trunk '0' stripped except where required like Italy landlines).
 */
export function formatInternationalPhone(
  phone: string | null | undefined,
  countryOrDialCode?: Country | string | null
): string {
  if (!phone) return '';
  const country = resolveCountry(countryOrDialCode);
  const dialDigits = getDialDigits(country);
  const subscriber = stripDialCode(phone, country, { stripTrunk: true });
  return subscriber ? `${dialDigits}${subscriber}` : '';
}

/**
 * Normalizes any phone number into digits-only E.164 format for wa.me links.
 * - Handles explicit '+' and '00' international prefixes (stripping erroneous trunk '0' after dial code).
 * - Uses per-country nationalLengths so 8-digit countries with 2-digit dial codes (SG, DK, NO)
 *   are NOT double-prefixed, and 11-digit local numbers (ID, DE) DO receive their dial code.
 * - Strips domestic trunk '0' (except where stripTrunkZero === false, e.g. Italy).
 * - Preserves foreign international numbers longer than max national length unchanged.
 */
export function normalizePhoneForWhatsApp(
  phone: string | null | undefined,
  countryOrDialCode?: Country | string | null
): string {
  if (!phone) return '';
  const raw = String(phone).trim();
  const hasPlus = raw.startsWith('+');
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  const country = resolveCountry(countryOrDialCode);
  const dialDigits = getDialDigits(country);
  const maxNationalLen = Math.max(...country.nationalLengths);

  if (digits.startsWith('00') && digits.length > 4) {
    digits = digits.slice(2);
    if (digits.startsWith(dialDigits) && country.stripTrunkZero !== false) {
      const after = digits.slice(dialDigits.length);
      if (after.startsWith('0') && country.nationalLengths.includes(stripDomesticTrunkZero(after, country).length)) {
        return `${dialDigits}${stripDomesticTrunkZero(after, country)}`;
      }
    }
    return digits;
  }

  if (hasPlus) {
    if (digits.startsWith(dialDigits) && country.stripTrunkZero !== false) {
      const after = digits.slice(dialDigits.length);
      if (after.startsWith('0') && country.nationalLengths.includes(stripDomesticTrunkZero(after, country).length)) {
        return `${dialDigits}${stripDomesticTrunkZero(after, country)}`;
      }
    }
    return digits;
  }

  // Already prefixed with this country's dial code (including SG/DK/NO 10-digit totals and erroneous trunk 0)
  if (digits.startsWith(dialDigits) && digits.length > dialDigits.length) {
    const afterDial = digits.slice(dialDigits.length);
    const afterDialNoZero = stripDomesticTrunkZero(afterDial, country);

    if (
      country.stripTrunkZero !== false &&
      afterDial.startsWith('0') &&
      country.nationalLengths.includes(afterDialNoZero.length) &&
      !country.nationalLengths.includes(digits.length)
    ) {
      return `${dialDigits}${afterDialNoZero}`;
    }

    if (
      country.nationalLengths.includes(afterDial.length) &&
      !country.nationalLengths.includes(digits.length)
    ) {
      return digits;
    }
  }

  // Local number (with optional domestic trunk '0')
  const noZero = stripDomesticTrunkZero(digits, country);
  if (
    country.nationalLengths.includes(noZero.length) ||
    country.nationalLengths.includes(digits.length) ||
    noZero.length <= maxNationalLen
  ) {
    return `${dialDigits}${noZero}`;
  }

  // Likely a foreign international number already containing another country's code
  return digits;
}

/**
 * Formats a stored phone number with a leading '+' for UI display.
 */
export function formatDisplayPhone(
  phone?: string | null,
  countryOrDialCode?: Country | string | null
): string {
  const normalized = normalizePhoneForWhatsApp(phone, countryOrDialCode);
  return normalized ? `+${normalized}` : '';
}

/**
 * Builds a canonical wa.me share link using country.ts normalization.
 */
export function buildWhatsAppLink(
  phone: string | null | undefined,
  text?: string,
  countryOrDialCode?: Country | string | null
): { cleanPhone: string; url: string } {
  const cleanPhone = normalizePhoneForWhatsApp(phone, countryOrDialCode);
  const url = text
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${cleanPhone}`;
  return { cleanPhone, url };
}

/**
 * Resolves the canonical ISO 4217 currency code (e.g. 'INR', 'USD', 'SEK', 'NOK', 'DKK').
 * Uses countryHint first so shared symbols like 'kr' or '€' resolve accurately.
 */
export function getCurrencyCode(
  currencyOrCode?: string | Country | null,
  countryHint?: Country | string | null
): string {
  if (countryHint) {
    const resolved = resolveCountry(countryHint);
    if (!currencyOrCode) return resolved.currencyCode;
    const raw = typeof currencyOrCode === 'string' ? currencyOrCode.trim() : currencyOrCode.currencyCode;
    if (raw === resolved.currency || raw.toUpperCase() === resolved.currencyCode) {
      return resolved.currencyCode;
    }
  }

  if (currencyOrCode && typeof currencyOrCode !== 'string') {
    return currencyOrCode.currencyCode;
  }

  if (currencyOrCode && currencyOrCode.trim()) {
    const matched = getCountryByCurrency(currencyOrCode);
    if (matched) return matched.currencyCode;
    const clean = currencyOrCode.trim();
    return LEGACY_CURRENCY_TO_CODE[clean] || clean.toUpperCase();
  }

  return DEFAULT_COUNTRY.currencyCode;
}

/**
 * Resolves a WinAnsi-safe currency label for standard PDF fonts (pdf-lib Courier/Helvetica).
 */
export function getPdfCurrency(
  currencyOrCode?: string | Country | null,
  countryHint?: Country | string | null
): string {
  if (countryHint) {
    const resolved = resolveCountry(countryHint);
    if (!currencyOrCode) return resolved.pdfCurrency;
    const raw = typeof currencyOrCode === 'string' ? currencyOrCode.trim() : currencyOrCode.currency;
    if (raw === resolved.currency || raw.toUpperCase() === resolved.currencyCode) {
      return resolved.pdfCurrency;
    }
  }

  if (currencyOrCode && typeof currencyOrCode !== 'string') {
    return currencyOrCode.pdfCurrency;
  }

  if (currencyOrCode && currencyOrCode.trim()) {
    const matched = getCountryByCurrency(currencyOrCode);
    if (matched) return matched.pdfCurrency;
    const cleaned = currencyOrCode.replace(/[^\x20-\x7E\xA0-\xFF]/g, '').trim();
    if (cleaned) return cleaned;
  }

  return DEFAULT_COUNTRY.pdfCurrency;
}

/**
 * Resolves a canonical display currency symbol from country.ts.
 */
export function getCurrencySymbol(
  input?:
    | Country
    | string
    | {
        country?: string | null;
        countryCode?: string | null;
        country_code?: string | null;
        currency?: string | null;
      }
    | null
): string {
  return resolveCountry(input).currency;
}

const GST_COUNTRIES = new Set(['IN', 'SG', 'AU', 'NZ', 'CA']);

/**
 * Returns a sensible generic default tax label when a store has not set one.
 */
export function getDefaultTaxLabel(countryOrCode?: Country | string | null): string {
  const country = resolveCountry(countryOrCode);
  return GST_COUNTRIES.has(country.code) ? 'GST' : 'Tax';
}

/**
 * Returns the canonical tenant fields to persist in Supabase for a chosen country.
 */
export function getTenantCountryFields(country: Country): {
  country: string;
  countryCode: string;
  currency: string;
} {
  return {
    country: country.code,
    countryCode: getDialDigits(country),
    currency: country.currency,
  };
}

/**
 * Automatically inspects the browser environment (localStorage, IANA timezone, navigator language)
 * to resolve the user's default country and dial code on public pages.
 */
export function detectBrowserCountry(): Country {
  if (typeof window === 'undefined') {
    return DEFAULT_COUNTRY;
  }

  // 1. Check persisted selection in localStorage
  try {
    const saved =
      localStorage.getItem('hynox_billing_country_code') ||
      localStorage.getItem('billdesk_country_code');
    if (saved) {
      const matched = COUNTRIES.find((c) => c.code.toUpperCase() === saved.toUpperCase());
      if (matched) return matched;
    }
  } catch {
    // Ignore storage errors
  }

  // 2. Check IANA timezone
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone) {
      const directCode = TIMEZONE_TO_COUNTRY[timeZone];
      if (directCode) {
        const matched = COUNTRIES.find((c) => c.code === directCode);
        if (matched) return matched;
      }

      for (const [tzKey, cCode] of Object.entries(TIMEZONE_TO_COUNTRY)) {
        if (timeZone.toLowerCase().includes(tzKey.toLowerCase())) {
          const matched = COUNTRIES.find((c) => c.code === cCode);
          if (matched) return matched;
        }
      }
    }
  } catch {
    // Ignore timezone detection errors
  }

  // 3. Check browser language (e.g. 'en-IN' -> 'IN')
  try {
    const langs = [navigator.language, ...(navigator.languages || [])].filter(Boolean);

    for (const lang of langs) {
      const parts = lang.split(/[-_]/);
      if (parts.length > 1) {
        const regionCode = parts[1].toUpperCase();
        const matched = COUNTRIES.find((c) => c.code === regionCode);
        if (matched) return matched;
      }
    }
  } catch {
    // Ignore language detection errors
  }

  return DEFAULT_COUNTRY;
}
