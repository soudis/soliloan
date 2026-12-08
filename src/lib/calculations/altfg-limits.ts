import { OfferingRegime, type Transaction, TransactionType } from '@prisma/client';
import { endOfDay, startOfDay, subMonths, subYears } from 'date-fns';
import { isClosingType } from '@/lib/transactions/closing-types';

/**
 * AltFG limits for Austrian projects, counted as ADR 0018 describes:
 * - an Emission whose offer period is still open counts with its Höchstbetrag, or with its
 *   Kredite once they add up to more;
 * - €250k and €2M: Kreditbeträge on their signing date within the last twelve months;
 * - €5M: the Einlagenstand of the money paid in within the last seven years;
 * - Kredite without an Emission do not count; lenders from every country do.
 */
export const ALTFG_INFORMATION_PACKAGE_LIMIT = 250_000;
export const ALTFG_TWELVE_MONTH_LIMIT = 2_000_000;
export const ALTFG_OUTSTANDING_LIMIT = 5_000_000;
/** € per Verbraucher*in and Emission within twelve months without an Anlegererklärung (AltFG § 3a). */
export const ALTFG_INVESTOR_LIMIT = 5_000;
export const ALTFG_WARNING_RATIO = 0.9;
const TWELVE_MONTHS = 12;
const OUTSTANDING_LOOKBACK_YEARS = 7;

export type AltfgOffering = {
  id: string;
  offerStart: Date;
  offerEnd: Date | null;
  maximumAmount: number;
  isPreferred: boolean;
};

export type AltfgLoan = {
  id: string;
  offeringId: string | null;
  lenderId: string;
  signDate: Date;
  /** Kreditbetrag */
  amount: number;
  /** Einlagenstand of the money paid in within the seven years up to the day the totals are computed for (`altfgPaidIn`) */
  paidIn: number;
};

export type AltfgTotals = {
  /** Counted against €250k and €2M */
  twelveMonths: number;
  /** Counted against €5M */
  outstanding: number;
};

export type AltfgLimitStatus = 'ok' | 'approaching' | 'exceeded';

export type AltfgLimitResult = {
  value: number;
  limit: number;
  status: AltfgLimitStatus;
};

export type AltfgLimits = {
  informationPackage: AltfgLimitResult;
  twelveMonths: AltfgLimitResult;
  outstanding: AltfgLimitResult;
};

/** The offer period includes its first and its last day. */
export function isOfferingOpen(offering: Pick<AltfgOffering, 'offerStart' | 'offerEnd'>, asOf: Date): boolean {
  if (startOfDay(offering.offerStart) > asOf) return false;
  return offering.offerEnd === null || endOfDay(offering.offerEnd) >= asOf;
}

function signedWithin(signDate: Date, from: Date, to: Date): boolean {
  return signDate > from && signDate <= endOfDay(to);
}

const PARTIAL_OUTFLOWS: TransactionType[] = [TransactionType.WITHDRAWAL, TransactionType.NOTRECLAIMEDPARTIAL];

/**
 * What a Kredit counts towards €5M on asOf: its Einlagenstand (Einzahlungen minus Teilrückzahlungen
 * and Teilerlassungen; interest never counts), but only the part paid in within the last seven
 * years. Repayments reduce the oldest money first, so the newest money is what is still owed.
 * Outflows are stored as negative amounts.
 */
export function altfgPaidIn(transactions: Pick<Transaction, 'type' | 'date' | 'amount'>[], asOf: Date): number {
  const until = endOfDay(asOf);
  const windowStart = subYears(asOf, OUTSTANDING_LOOKBACK_YEARS);
  let einlagenstand = 0;
  let paidInWithinWindow = 0;
  const inOrder = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());
  for (const transaction of inOrder) {
    if (transaction.date > until) break;
    if (isClosingType(transaction.type)) {
      einlagenstand = 0;
      paidInWithinWindow = 0;
    } else if (transaction.type === TransactionType.DEPOSIT) {
      einlagenstand += transaction.amount;
      if (transaction.date > windowStart) paidInWithinWindow += transaction.amount;
    } else if (PARTIAL_OUTFLOWS.includes(transaction.type)) {
      einlagenstand += transaction.amount;
    }
  }
  return Math.max(0, Math.min(einlagenstand, paidInWithinWindow));
}

export function computeAltfgTotals({
  offerings,
  loans,
  asOf,
}: {
  offerings: AltfgOffering[];
  loans: AltfgLoan[];
  asOf: Date;
}): AltfgTotals {
  const twelveMonthsFrom = subMonths(asOf, TWELVE_MONTHS);
  let twelveMonths = 0;
  let outstanding = 0;

  for (const offering of offerings) {
    if (startOfDay(offering.offerStart) > asOf) continue;

    let offeringTwelveMonths = 0;
    let offeringOutstanding = 0;
    for (const loan of loans) {
      if (loan.offeringId !== offering.id) continue;
      if (signedWithin(loan.signDate, twelveMonthsFrom, asOf)) offeringTwelveMonths += loan.amount;
      if (loan.signDate <= endOfDay(asOf)) offeringOutstanding += loan.paidIn;
    }

    // An open Emission counts with its Höchstbetrag, or with its Kredite once they add up to more.
    if (isOfferingOpen(offering, asOf)) {
      offeringTwelveMonths = Math.max(offering.maximumAmount, offeringTwelveMonths);
      offeringOutstanding = Math.max(offering.maximumAmount, offeringOutstanding);
    }
    twelveMonths += offeringTwelveMonths;
    outstanding += offeringOutstanding;
  }

  return { twelveMonths, outstanding };
}

function limitResult(value: number, limit: number, reachedCounts: boolean): AltfgLimitResult {
  const exceeded = reachedCounts ? value >= limit : value > limit;
  if (exceeded) return { value, limit, status: 'exceeded' };
  if (value >= limit * ALTFG_WARNING_RATIO) return { value, limit, status: 'approaching' };
  return { value, limit, status: 'ok' };
}

/**
 * €2M: "erreicht oder übersteigt" (AltFG § 3 Abs 1 Z 1); €5M: "übersteigt" (Z 2);
 * the Infopaket is due above €250k (§ 4 Abs 1).
 */
export function evaluateAltfgLimits(totals: AltfgTotals): AltfgLimits {
  return {
    informationPackage: limitResult(totals.twelveMonths, ALTFG_INFORMATION_PACKAGE_LIMIT, false),
    twelveMonths: limitResult(totals.twelveMonths, ALTFG_TWELVE_MONTH_LIMIT, true),
    outstanding: limitResult(totals.outstanding, ALTFG_OUTSTANDING_LIMIT, false),
  };
}

/**
 * The days a new or edited Emission is tested on ("kann dazu führen", AltFG § 3 Abs 1): its first
 * day, when it was planned; its last day once that has passed, so the Kredite it took in count for
 * an Emission entered after the fact; and today while it is still open, since a change today must
 * hold today. An Emission is never tested against a day outside its own offer period.
 */
export function offeringTestDates(candidate: Pick<AltfgOffering, 'offerStart' | 'offerEnd'>, today: Date): Date[] {
  const start = endOfDay(candidate.offerStart);
  if (start >= today) return [start];
  if (isOfferingOpen(candidate, today)) return [start, today];
  const end = candidate.offerEnd ? endOfDay(candidate.offerEnd) : null;
  return end && end > start ? [start, end] : [start];
}

/**
 * The totals on one test day (`offeringTestDates`) with the candidate in place of its stored
 * version. Kredite without an Emission count with the Emission the save will assign them to by
 * their signing date.
 */
export function forecastOfferingLimits({
  offerings,
  loans,
  candidate,
  asOf,
}: {
  offerings: AltfgOffering[];
  loans: AltfgLoan[];
  candidate: AltfgOffering;
  asOf: Date;
}): { asOf: Date; totals: AltfgTotals; limits: AltfgLimits } {
  const withCandidate = [...offerings.filter((offering) => offering.id !== candidate.id), candidate];
  const assigned = loans.map((loan) =>
    loan.offeringId ? loan : { ...loan, offeringId: pickOfferingForSignDate(withCandidate, loan.signDate)?.id ?? null },
  );
  const totals = computeAltfgTotals({ offerings: withCandidate, loans: assigned, asOf });
  return { asOf, totals, limits: evaluateAltfgLimits(totals) };
}

/** Of the forecasts for several test days, the one closest to a limit. */
export function tightestForecast<T extends { totals: AltfgTotals }>(forecasts: T[]): T {
  const load = ({ totals }: T) =>
    Math.max(totals.twelveMonths / ALTFG_TWELVE_MONTH_LIMIT, totals.outstanding / ALTFG_OUTSTANDING_LIMIT);
  return forecasts.reduce((tightest, next) => (load(next) > load(tightest) ? next : tightest));
}

export type AltfgHeadroomLimit = 'twelveMonths' | 'outstanding' | 'informationPackage';

export type AltfgHeadroom = {
  /** The largest Höchstbetrag the planned Emission can have without breaking a limit */
  maximumAmount: number;
  limitedBy: AltfgHeadroomLimit;
  /** The headroom under each limit; €250k only counts for an Emission without Infopaket */
  byLimit: { twelveMonths: number; outstanding: number; informationPackage: number | null };
};

const toCurrency = (value: number) => Math.max(0, Math.round(value * 100) / 100);

/**
 * The headroom for a planned Emission on one test day (ADR 0018): while open it counts with its
 * Höchstbetrag against both limits, on top of everything else that counts that day. €2M must not
 * be reached, so the headroom stays one cent below it; €5M and €250k may be reached.
 */
export function offeringHeadroom({
  offerings,
  loans,
  candidate,
  asOf,
}: {
  offerings: AltfgOffering[];
  loans: AltfgLoan[];
  candidate: AltfgOffering & { regime: OfferingRegime };
  asOf: Date;
}): AltfgHeadroom {
  const withCandidate = [...offerings.filter((offering) => offering.id !== candidate.id), candidate];
  const others = loans
    .map((loan) =>
      loan.offeringId
        ? loan
        : { ...loan, offeringId: pickOfferingForSignDate(withCandidate, loan.signDate)?.id ?? null },
    )
    .filter((loan) => loan.offeringId !== candidate.id);
  const totals = computeAltfgTotals({
    offerings: offerings.filter((offering) => offering.id !== candidate.id),
    loans: others,
    asOf,
  });

  return headroomFrom({
    twelveMonths: toCurrency(ALTFG_TWELVE_MONTH_LIMIT - 0.01 - totals.twelveMonths),
    outstanding: toCurrency(ALTFG_OUTSTANDING_LIMIT - totals.outstanding),
    informationPackage:
      candidate.regime === OfferingRegime.WITHOUT_INFORMATION_PACKAGE
        ? toCurrency(ALTFG_INFORMATION_PACKAGE_LIMIT - totals.twelveMonths)
        : null,
  });
}

function headroomFrom(byLimit: AltfgHeadroom['byLimit']): AltfgHeadroom {
  const candidates: [AltfgHeadroomLimit, number][] = [
    ['twelveMonths', byLimit.twelveMonths],
    ['outstanding', byLimit.outstanding],
    ...(byLimit.informationPackage === null
      ? []
      : [['informationPackage', byLimit.informationPackage] as [AltfgHeadroomLimit, number]]),
  ];
  const [limitedBy, maximumAmount] = candidates.reduce((tightest, next) => (next[1] < tightest[1] ? next : tightest));
  return { maximumAmount, limitedBy, byLimit };
}

/** Of the headrooms on several test days, the smallest under each limit. */
export function tightestHeadroom(headrooms: AltfgHeadroom[]): AltfgHeadroom {
  const min = (pick: (headroom: AltfgHeadroom) => number) => Math.min(...headrooms.map(pick));
  const packages = headrooms.map((headroom) => headroom.byLimit.informationPackage);
  return headroomFrom({
    twelveMonths: min((headroom) => headroom.byLimit.twelveMonths),
    outstanding: min((headroom) => headroom.byLimit.outstanding),
    informationPackage: packages.some((value) => value === null) ? null : Math.min(...(packages as number[])),
  });
}

type OfferingTerms = Pick<AltfgOffering, 'offerStart' | 'offerEnd' | 'maximumAmount'> & { regime: OfferingRegime };

/**
 * The limits test a planned Emission (ADR 0018). A stored Emission is tested again only when a
 * change can make it take in more: a higher Höchstbetrag, a longer Angebotszeitraum, or dropping
 * the Infopaket (which brings in the €250k limit).
 */
export function offeringChangeNeedsLimitCheck(stored: OfferingTerms | null, next: OfferingTerms): boolean {
  if (!stored) return true;
  const endsLater =
    stored.offerEnd !== null && (next.offerEnd === null || startOfDay(next.offerEnd) > startOfDay(stored.offerEnd));
  return (
    next.maximumAmount > stored.maximumAmount ||
    startOfDay(next.offerStart) < startOfDay(stored.offerStart) ||
    endsLater ||
    (next.regime === OfferingRegime.WITHOUT_INFORMATION_PACKAGE && stored.regime !== next.regime)
  );
}

/** The Kreditbeträge one Kreditgeber*in signed in one Emission within the twelve months up to asOf. */
export function investorAmountInOffering({
  loans,
  lenderId,
  offeringId,
  asOf,
}: {
  loans: Pick<AltfgLoan, 'lenderId' | 'offeringId' | 'signDate' | 'amount'>[];
  lenderId: string;
  offeringId: string;
  asOf: Date;
}): number {
  const from = subMonths(asOf, TWELVE_MONTHS);
  return loans
    .filter((loan) => loan.lenderId === lenderId && loan.offeringId === offeringId)
    .filter((loan) => signedWithin(loan.signDate, from, asOf))
    .reduce((sum, loan) => sum + loan.amount, 0);
}

/** What the Kredite of an Emission still owe as Einlagenstand, as it counts towards €5M once the Emission is closed. */
export function offeringOutstanding(offeringId: string, loans: Pick<AltfgLoan, 'offeringId' | 'paidIn'>[]): number {
  return loans.filter((loan) => loan.offeringId === offeringId).reduce((sum, loan) => sum + loan.paidIn, 0);
}

/** The Kreditbeträge of all Kredite in an Emission, checked against its Höchstbetrag. */
export function offeringIntake(offeringId: string, loans: Pick<AltfgLoan, 'offeringId' | 'amount'>[]): number {
  return loans.filter((loan) => loan.offeringId === offeringId).reduce((sum, loan) => sum + loan.amount, 0);
}

/**
 * The Emission a Kredit belongs to by its signing date: the one whose offer period contains it.
 * When periods overlap, the preferred Emission wins, then the one that started last.
 */
export function pickOfferingForSignDate<T extends Pick<AltfgOffering, 'offerStart' | 'offerEnd' | 'isPreferred'>>(
  offerings: T[],
  signDate: Date,
): T | null {
  const candidates = offerings.filter((offering) => isOfferingOpen(offering, signDate));
  if (candidates.length === 0) return null;
  return (
    candidates.find((offering) => offering.isPreferred) ??
    [...candidates].sort((a, b) => b.offerStart.getTime() - a.offerStart.getTime())[0]
  );
}
