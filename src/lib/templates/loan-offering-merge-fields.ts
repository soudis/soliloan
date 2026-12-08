import type { Prisma } from '@prisma/client';

import { versionValidOn } from '@/lib/information-packages/version-state';
import { formatDateLong, formatDateShort } from '@/lib/utils';

/** Prisma include on a Kredit for its Emission and that Emission's Infopaket-Versionen. */
export const loanOfferingTemplateInclude = {
  select: {
    number: true,
    name: true,
    offerStart: true,
    offerEnd: true,
    loanPurpose: true,
    packageVersions: { select: { number: true, validFrom: true } },
  },
} satisfies Prisma.OfferingDefaultArgs;

type TemplateOffering = {
  number: number;
  name: string;
  offerStart: Date;
  offerEnd: Date | null;
  loanPurpose: string;
  packageVersions: { number: number; validFrom: Date | null }[];
};

const asDate = (value: unknown): Date | null => {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
};

function readOffering(loan: Record<string, unknown>): TemplateOffering | null {
  const offering = loan.offering;
  if (!offering || typeof offering !== 'object') return null;
  const record = offering as Record<string, unknown>;
  const offerStart = asDate(record.offerStart);
  if (typeof record.number !== 'number' || typeof record.name !== 'string' || !offerStart) return null;
  const versions = Array.isArray(record.packageVersions) ? record.packageVersions : [];
  return {
    number: record.number,
    name: record.name,
    offerStart,
    offerEnd: asDate(record.offerEnd),
    loanPurpose: typeof record.loanPurpose === 'string' ? record.loanPurpose : '',
    packageVersions: versions.flatMap((version) => {
      if (!version || typeof version !== 'object') return [];
      const { number, validFrom } = version as Record<string, unknown>;
      return typeof number === 'number' ? [{ number, validFrom: asDate(validFrom) }] : [];
    }),
  };
}

/** The Kredit's Emission and the Infopaket-Version valid on its signing date (latest "gültig ab" on or before it). */
function resolveLoanOffering(loan: Record<string, unknown>) {
  const offering = readOffering(loan);
  const signDate = asDate(loan.signDate);
  const version = offering && signDate ? versionValidOn(offering.packageVersions, signDate) : null;
  return { offering, version };
}

/**
 * Display merge fields `loan.offering.*` and `loan.informationPackage.*`. Empty strings when the Kredit
 * has no Emission or no Infopaket-Version was valid on its signing date, so the tags render blank.
 */
export function loanOfferingMergeFields(loan: Record<string, unknown>, locale: string) {
  const { offering, version } = resolveLoanOffering(loan);
  return {
    offering: {
      number: offering ? String(offering.number) : '',
      name: offering?.name ?? '',
      offerStart: formatDateShort(offering?.offerStart, locale),
      offerStartLong: formatDateLong(offering?.offerStart, locale),
      offerEnd: formatDateShort(offering?.offerEnd, locale),
      offerEndLong: formatDateLong(offering?.offerEnd, locale),
      loanPurpose: offering?.loanPurpose ?? '',
    },
    informationPackage: {
      versionNumber: version ? String(version.number) : '',
      validFrom: formatDateShort(version?.validFrom, locale),
      validFromLong: formatDateLong(version?.validFrom, locale),
    },
  };
}

/** Typed values of the same fields for template Bedingungen. */
export function rawLoanOfferingFields(loan: Record<string, unknown>) {
  const { offering, version } = resolveLoanOffering(loan);
  return {
    offering: {
      number: offering?.number ?? null,
      name: offering?.name ?? '',
      offerStart: offering?.offerStart ?? null,
      offerEnd: offering?.offerEnd ?? null,
      loanPurpose: offering?.loanPurpose ?? '',
    },
    informationPackage: {
      versionNumber: version?.number ?? null,
      validFrom: version?.validFrom ?? null,
    },
  };
}
