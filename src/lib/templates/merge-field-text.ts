import type { Country, DurationType, InterestMethod } from '@prisma/client';

const NUMBER_WORDS = [
  '',
  'ein',
  'zwei',
  'drei',
  'vier',
  'fünf',
  'sechs',
  'sieben',
  'acht',
  'neun',
  'zehn',
  'elf',
  'zwölf',
];

/**
 * The Kündigungsfrist as contracts write it ("Die Kündigungsfrist beträgt sechs Monate"):
 * numbers up to twelve in words, larger ones as digits.
 */
export function terminationPeriodText(period: number | null | undefined, type: DurationType | null | undefined) {
  if (period == null || period <= 0 || !type) return '';
  const months = type === 'MONTHS';
  if (period === 1) return months ? 'einen Monat' : 'ein Jahr';
  const count = Number.isInteger(period) && period <= 12 ? NUMBER_WORDS[period] : String(period);
  return `${count} ${months ? 'Monate' : 'Jahre'}`;
}

/** The postcode, with the country code in front ("DE-12345") when the address is in another country than the project. */
export function postalCodeWithCountry(
  zip: string | null | undefined,
  country: Country | string | null | undefined,
  homeCountry: Country | string | null | undefined,
) {
  if (!zip) return '';
  return country && homeCountry && country !== homeCountry ? `${country}-${zip}` : zip;
}

/** The address on separate lines, for an address block; empty parts are left out. */
export function addressLines(
  address: {
    street?: string | null;
    addon?: string | null;
    zip?: string | null;
    place?: string | null;
    country?: Country | string | null;
  },
  homeCountry: Country | string | null | undefined,
) {
  const cityLine = [postalCodeWithCountry(address.zip, address.country, homeCountry), address.place ?? '']
    .filter(Boolean)
    .join(' ');
  return [address.street, address.addon, cityLine].filter(Boolean).join('\n');
}

/** Whether a Kredit's interest is compounded: its own Zinsmethode, or the project's when it has none. */
export function usesCompoundInterest(
  loanMethod: InterestMethod | null | undefined,
  projectMethod: InterestMethod | null | undefined,
) {
  const method = loanMethod ?? projectMethod;
  return !!method && method.endsWith('_COMPOUND') && !method.endsWith('_NOCOMPOUND');
}
