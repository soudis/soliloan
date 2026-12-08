import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OfferingRegime, TransactionType } from '@prisma/client';

import {
  type AltfgLoan,
  type AltfgOffering,
  altfgPaidIn,
  computeAltfgTotals,
  evaluateAltfgLimits,
  forecastOfferingLimits,
  investorAmountInOffering,
  offeringChangeNeedsLimitCheck,
  offeringHeadroom,
  offeringIntake,
  offeringOutstanding,
  offeringTestDates,
  pickOfferingForSignDate,
  tightestForecast,
  tightestHeadroom,
} from './altfg-limits';

const day = (iso: string) => new Date(`${iso}T12:00:00`);

function offering(overrides: Partial<AltfgOffering> & { id: string }): AltfgOffering {
  return {
    offerStart: day('2026-01-01'),
    offerEnd: null,
    maximumAmount: 1_000_000,
    isPreferred: false,
    ...overrides,
  };
}

function loan(overrides: Partial<AltfgLoan> & { id: string }): AltfgLoan {
  return {
    offeringId: 'o1',
    lenderId: 'l1',
    signDate: day('2026-03-01'),
    amount: 10_000,
    paidIn: 10_000,
    ...overrides,
  };
}

describe('computeAltfgTotals', () => {
  it('counts an open Emission with its Höchstbetrag, not with its Kredite', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', maximumAmount: 800_000 })],
      loans: [loan({ id: 'k1', amount: 50_000 })],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 800_000);
    assert.equal(totals.outstanding, 800_000);
  });

  it('counts an open Emission with its Kredite once they add up to more than its Höchstbetrag', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', maximumAmount: 100_000 })],
      loans: [loan({ id: 'k1', amount: 90_000, paidIn: 95_000 }), loan({ id: 'k2', amount: 40_000, paidIn: 40_000 })],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 130_000);
    assert.equal(totals.outstanding, 135_000);
  });

  it('counts a closed Emission with the Kreditbeträge signed in the last twelve months', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', offerStart: day('2024-01-01'), offerEnd: day('2026-02-28') })],
      loans: [
        loan({ id: 'old', signDate: day('2025-05-01'), amount: 100_000 }),
        loan({ id: 'recent', signDate: day('2025-09-01'), amount: 30_000 }),
      ],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 30_000);
  });

  it('does not reduce the twelve-month total by repayments', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', offerEnd: day('2026-04-01') })],
      loans: [loan({ id: 'repaid', amount: 100_000, paidIn: 0 })],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 100_000);
    assert.equal(totals.outstanding, 0);
  });

  it('counts closed Emissionen with the Einlagenstand of their Kredite towards €5M', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', offerStart: day('2018-01-01'), offerEnd: day('2026-01-31') })],
      loans: [
        loan({ id: 'repaid', signDate: day('2019-01-15'), amount: 200_000, paidIn: 0 }),
        loan({ id: 'running', signDate: day('2019-07-01'), amount: 100_000, paidIn: 80_000 }),
      ],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.outstanding, 80_000);
  });

  it('does not count Kredite without an Emission', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', offerEnd: day('2026-04-01') })],
      loans: [loan({ id: 'k1', amount: 40_000 }), loan({ id: 'free', offeringId: null, amount: 900_000 })],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 40_000);
    assert.equal(totals.outstanding, 10_000);
  });

  it('does not count an Emission that has not started yet', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'future', offerStart: day('2027-01-01') })],
      loans: [],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 0);
  });
});

describe('evaluateAltfgLimits', () => {
  it('treats €2M as reached at exactly €2M and €5M only as exceeded above €5M', () => {
    const limits = evaluateAltfgLimits({ twelveMonths: 2_000_000, outstanding: 5_000_000 });

    assert.equal(limits.twelveMonths.status, 'exceeded');
    assert.equal(limits.outstanding.status, 'approaching');
    assert.equal(limits.informationPackage.status, 'exceeded');
  });

  it('warns from 90 % of a limit', () => {
    const limits = evaluateAltfgLimits({ twelveMonths: 225_000, outstanding: 4_400_000 });

    assert.equal(limits.informationPackage.status, 'approaching');
    assert.equal(limits.twelveMonths.status, 'ok');
    assert.equal(limits.outstanding.status, 'ok');
  });
});

describe('forecastOfferingLimits', () => {
  it('reproduces the worked example of the 2018 Materialien: €4M outstanding plus a planned €1.3M offer exceeds €5M', () => {
    const offerings = [
      offering({ id: 'o1', offerStart: day('2019-01-01'), offerEnd: day('2019-06-30'), maximumAmount: 2_000_000 }),
      offering({ id: 'o2', offerStart: day('2021-01-01'), offerEnd: day('2021-06-30'), maximumAmount: 2_500_000 }),
    ];
    const loans = [
      loan({ id: 'a', offeringId: 'o1', signDate: day('2019-03-01'), amount: 2_000_000, paidIn: 1_500_000 }),
      loan({ id: 'b', offeringId: 'o2', signDate: day('2021-03-01'), amount: 2_500_000, paidIn: 2_500_000 }),
    ];
    const planned = offering({ id: 'o3', offerStart: day('2023-09-01'), maximumAmount: 1_300_000 });

    const forecast = forecastOfferingLimits({ offerings, loans, candidate: planned, asOf: day('2023-09-01') });

    assert.equal(forecast.totals.outstanding, 5_300_000);
    assert.equal(forecast.limits.outstanding.status, 'exceeded');
  });

  it('replaces the stored version of an edited Emission with the candidate', () => {
    const stored = offering({ id: 'o1', maximumAmount: 3_000_000 });
    const edited = { ...stored, maximumAmount: 1_500_000 };

    const forecast = forecastOfferingLimits({
      offerings: [stored],
      loans: [],
      candidate: edited,
      asOf: day('2026-06-01'),
    });

    assert.equal(forecast.totals.twelveMonths, 1_500_000);
    assert.equal(forecast.limits.twelveMonths.status, 'ok');
  });

  it('counts the Kredite without an Emission that the save assigns to the candidate', () => {
    const recorded = offering({
      id: 'new',
      offerStart: day('2025-09-01'),
      offerEnd: day('2026-03-31'),
      maximumAmount: 100_000,
    });

    const forecast = forecastOfferingLimits({
      offerings: [],
      loans: [
        loan({ id: 'inside', offeringId: null, signDate: day('2025-12-01'), amount: 2_100_000 }),
        loan({ id: 'outside', offeringId: null, signDate: day('2025-06-01'), amount: 500_000 }),
      ],
      candidate: recorded,
      asOf: day('2026-03-31'),
    });

    assert.equal(forecast.totals.twelveMonths, 2_100_000);
    assert.equal(forecast.limits.twelveMonths.status, 'exceeded');
  });
});

describe('investorAmountInOffering', () => {
  it('sums one Kreditgeber*in’s Kreditbeträge in one Emission over the twelve months up to the signing date', () => {
    const loans = [
      loan({ id: 'k1', signDate: day('2025-01-10'), amount: 3_000 }),
      loan({ id: 'k2', signDate: day('2025-09-01'), amount: 2_000 }),
      loan({ id: 'other-offering', offeringId: 'o2', signDate: day('2025-10-01'), amount: 4_000 }),
      loan({ id: 'other-lender', lenderId: 'l2', signDate: day('2025-10-01'), amount: 4_000 }),
    ];

    const total = investorAmountInOffering({
      loans,
      lenderId: 'l1',
      offeringId: 'o1',
      asOf: day('2026-02-01'),
    });

    assert.equal(total, 2_000);
  });
});

describe('offeringIntake', () => {
  it('sums the Kreditbeträge of an Emission', () => {
    assert.equal(
      offeringIntake('o1', [loan({ id: 'k1', amount: 5_000 }), loan({ id: 'k2', offeringId: 'o2', amount: 7_000 })]),
      5_000,
    );
  });
});

describe('pickOfferingForSignDate', () => {
  it('picks the Emission whose offer period contains the signing date', () => {
    const offerings = [
      offering({ id: 'o1', offerStart: day('2024-01-01'), offerEnd: day('2024-12-31') }),
      offering({ id: 'o2', offerStart: day('2025-01-01'), offerEnd: null }),
    ];

    assert.equal(pickOfferingForSignDate(offerings, day('2024-06-01'))?.id, 'o1');
    assert.equal(pickOfferingForSignDate(offerings, day('2026-06-01'))?.id, 'o2');
    assert.equal(pickOfferingForSignDate(offerings, day('2023-06-01')), null);
  });

  it('counts the first and the last day of the offer period', () => {
    const offerings = [offering({ id: 'o1', offerStart: day('2024-01-01'), offerEnd: day('2024-12-31') })];

    assert.equal(pickOfferingForSignDate(offerings, new Date('2024-01-01T00:00:00'))?.id, 'o1');
    assert.equal(pickOfferingForSignDate(offerings, new Date('2024-12-31T23:30:00'))?.id, 'o1');
  });

  it('prefers the flagged Emission when offer periods overlap', () => {
    const offerings = [
      offering({ id: 'o1', offerStart: day('2024-01-01') }),
      offering({ id: 'o2', offerStart: day('2024-06-01'), isPreferred: true }),
    ];

    assert.equal(pickOfferingForSignDate(offerings, day('2024-07-01'))?.id, 'o2');
  });
});

describe('altfgPaidIn', () => {
  const zahlung = (type: TransactionType, iso: string, amount: number) => ({ type, date: day(iso), amount });

  it('is the Einlagenstand: Einzahlungen minus Teilrückzahlungen and Teilerlassungen, without interest', () => {
    const paidIn = altfgPaidIn(
      [
        zahlung(TransactionType.DEPOSIT, '2024-01-10', 10_000),
        zahlung(TransactionType.INTEREST, '2024-12-31', 150),
        zahlung(TransactionType.INTERESTCARRYOVER, '2024-01-10', 80),
        zahlung(TransactionType.INTERESTPAYMENT, '2025-01-05', -150),
        zahlung(TransactionType.WITHDRAWAL, '2025-03-01', -2_000),
        zahlung(TransactionType.NOTRECLAIMEDPARTIAL, '2025-04-01', -500),
      ],
      day('2026-06-01'),
    );

    assert.equal(paidIn, 7_500);
  });

  it('is zero after a Rückzahlung or Erlassung and counts what is paid in afterwards', () => {
    const closed = altfgPaidIn(
      [
        zahlung(TransactionType.DEPOSIT, '2024-01-10', 10_000),
        zahlung(TransactionType.TERMINATION, '2025-01-10', -10_300),
      ],
      day('2026-06-01'),
    );
    const reopened = altfgPaidIn(
      [
        zahlung(TransactionType.DEPOSIT, '2024-01-10', 10_000),
        zahlung(TransactionType.NOTRECLAIMED, '2025-01-10', -10_000),
        zahlung(TransactionType.DEPOSIT, '2025-02-01', 3_000),
      ],
      day('2026-06-01'),
    );

    assert.equal(closed, 0);
    assert.equal(reopened, 3_000);
  });

  it('ignores Zahlungen after the day it is computed for', () => {
    const paidIn = altfgPaidIn(
      [zahlung(TransactionType.DEPOSIT, '2026-01-10', 10_000), zahlung(TransactionType.DEPOSIT, '2026-07-01', 5_000)],
      day('2026-06-01'),
    );

    assert.equal(paidIn, 10_000);
  });

  it('leaves out money paid in more than seven years ago, and repayments reduce the oldest money first', () => {
    const paidIn = altfgPaidIn(
      [
        zahlung(TransactionType.DEPOSIT, '2018-01-10', 10_000),
        zahlung(TransactionType.DEPOSIT, '2024-01-10', 5_000),
        zahlung(TransactionType.WITHDRAWAL, '2025-01-10', -3_000),
      ],
      day('2026-06-01'),
    );
    const mostlyRepaid = altfgPaidIn(
      [
        zahlung(TransactionType.DEPOSIT, '2018-01-10', 10_000),
        zahlung(TransactionType.DEPOSIT, '2024-01-10', 5_000),
        zahlung(TransactionType.WITHDRAWAL, '2025-01-10', -12_000),
      ],
      day('2026-06-01'),
    );

    assert.equal(paidIn, 5_000);
    assert.equal(mostlyRepaid, 3_000);
  });
});

describe('offeringChangeNeedsLimitCheck', () => {
  const stored = {
    offerStart: day('2026-01-01'),
    offerEnd: day('2026-12-31'),
    maximumAmount: 500_000,
    regime: OfferingRegime.WITH_INFORMATION_PACKAGE,
  };

  it('checks a new Emission', () => {
    assert.equal(offeringChangeNeedsLimitCheck(null, stored), true);
  });

  it('does not check a change that cannot raise what the Emission takes in', () => {
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored }), false);
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, maximumAmount: 400_000 }), false);
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, offerEnd: day('2026-10-31') }), false);
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, offerStart: day('2026-02-01') }), false);
  });

  it('checks a higher Höchstbetrag, a longer Angebotszeitraum and a switch to no Infopaket', () => {
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, maximumAmount: 600_000 }), true);
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, offerEnd: day('2027-03-31') }), true);
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, offerEnd: null }), true);
    assert.equal(offeringChangeNeedsLimitCheck(stored, { ...stored, offerStart: day('2025-12-01') }), true);
    assert.equal(
      offeringChangeNeedsLimitCheck(stored, { ...stored, regime: OfferingRegime.WITHOUT_INFORMATION_PACKAGE }),
      true,
    );
  });
});

describe('offeringHeadroom', () => {
  const closed = offering({
    id: 'o1',
    offerStart: day('2022-01-01'),
    offerEnd: day('2026-05-31'),
    maximumAmount: 5_000_000,
  });

  it('is the largest Höchstbetrag below €2M in twelve months and at most €5M outstanding, and names the tighter limit', () => {
    const headroom = offeringHeadroom({
      offerings: [closed],
      loans: [
        loan({ id: 'old', signDate: day('2023-03-01'), amount: 3_000_000, paidIn: 2_800_000 }),
        loan({ id: 'recent', signDate: day('2026-02-01'), amount: 300_000, paidIn: 300_000 }),
      ],
      candidate: {
        ...offering({ id: 'new', offerStart: day('2026-06-01'), offerEnd: day('2027-05-31') }),
        regime: OfferingRegime.WITH_INFORMATION_PACKAGE,
      },
      asOf: day('2026-06-01'),
    });

    assert.deepEqual(headroom, {
      maximumAmount: 1_699_999.99,
      limitedBy: 'twelveMonths',
      byLimit: { twelveMonths: 1_699_999.99, outstanding: 1_900_000, informationPackage: null },
    });
  });

  it('is set by the €5M limit when the Einlagenstand is high', () => {
    const headroom = offeringHeadroom({
      offerings: [closed],
      loans: [loan({ id: 'old', signDate: day('2023-03-01'), amount: 4_800_000, paidIn: 4_600_000 })],
      candidate: {
        ...offering({ id: 'new', offerStart: day('2026-06-01') }),
        regime: OfferingRegime.WITH_INFORMATION_PACKAGE,
      },
      asOf: day('2026-06-01'),
    });

    assert.equal(headroom.maximumAmount, 400_000);
    assert.equal(headroom.limitedBy, 'outstanding');
  });

  it('is set by €250k for an Emission without Infopaket, and never below zero', () => {
    const withoutPackage = offeringHeadroom({
      offerings: [closed],
      loans: [loan({ id: 'recent', signDate: day('2026-02-01'), amount: 200_000, paidIn: 200_000 })],
      candidate: {
        ...offering({ id: 'new', offerStart: day('2026-06-01') }),
        regime: OfferingRegime.WITHOUT_INFORMATION_PACKAGE,
      },
      asOf: day('2026-06-01'),
    });
    const none = offeringHeadroom({
      offerings: [closed],
      loans: [loan({ id: 'recent', signDate: day('2026-02-01'), amount: 2_100_000, paidIn: 2_100_000 })],
      candidate: {
        ...offering({ id: 'new', offerStart: day('2026-06-01') }),
        regime: OfferingRegime.WITH_INFORMATION_PACKAGE,
      },
      asOf: day('2026-06-01'),
    });

    assert.equal(withoutPackage.maximumAmount, 50_000);
    assert.equal(withoutPackage.limitedBy, 'informationPackage');
    assert.equal(none.maximumAmount, 0);
  });

  it('leaves out the stored version of an edited Emission', () => {
    const stored = offering({ id: 'o2', offerStart: day('2026-01-01'), maximumAmount: 1_000_000 });
    const headroom = offeringHeadroom({
      offerings: [stored],
      loans: [loan({ id: 'k', offeringId: 'o2', signDate: day('2026-02-01'), amount: 100_000, paidIn: 100_000 })],
      candidate: { ...stored, regime: OfferingRegime.WITH_INFORMATION_PACKAGE },
      asOf: day('2026-06-01'),
    });

    assert.equal(headroom.maximumAmount, 1_999_999.99);
  });
});

describe('offeringTestDates', () => {
  const today = day('2026-06-01');

  it('tests a planned Emission on its first day', () => {
    const dates = offeringTestDates({ offerStart: day('2026-09-01'), offerEnd: null }, today);
    assert.deepEqual(
      dates.map((date) => date.toDateString()),
      [day('2026-09-01').toDateString()],
    );
  });

  it('tests a running Emission on its first day and today', () => {
    const dates = offeringTestDates({ offerStart: day('2025-01-01'), offerEnd: null }, today);
    assert.deepEqual(
      dates.map((date) => date.toDateString()),
      [day('2025-01-01').toDateString(), today.toDateString()],
    );
  });

  it('tests an Emission entered after the fact on its first and last day, never today', () => {
    const dates = offeringTestDates({ offerStart: day('2019-01-01'), offerEnd: day('2020-12-31') }, today);
    assert.deepEqual(
      dates.map((date) => date.toDateString()),
      [day('2019-01-01').toDateString(), day('2020-12-31').toDateString()],
    );
  });
});

describe('back-dated Emissionen', () => {
  // The first Emission ran 2019–2020; the second, entered today, ran 2021–2023. Today's Kredite of
  // a third, open Emission must not count against the second.
  const first = offering({
    id: 'o1',
    offerStart: day('2019-01-01'),
    offerEnd: day('2020-12-31'),
    maximumAmount: 1_500_000,
  });
  const current = offering({ id: 'o3', offerStart: day('2024-01-01'), offerEnd: null, maximumAmount: 1_800_000 });
  const second = {
    ...offering({ id: 'o2', offerStart: day('2021-01-01'), offerEnd: day('2023-12-31'), maximumAmount: 500_000 }),
    regime: OfferingRegime.WITH_INFORMATION_PACKAGE,
  };
  const loans = [
    loan({ id: 'a', offeringId: 'o1', signDate: day('2020-06-01'), amount: 300_000, paidIn: 300_000 }),
    loan({ id: 'b', offeringId: 'o3', signDate: day('2026-03-01'), amount: 1_900_000, paidIn: 1_900_000 }),
  ];
  const today = day('2026-06-01');

  it('is tested on its own days, not against today', () => {
    const forecast = tightestForecast(
      offeringTestDates(second, today).map((asOf) =>
        forecastOfferingLimits({ offerings: [first, current], loans, candidate: second, asOf }),
      ),
    );
    const headroom = tightestHeadroom(
      offeringTestDates(second, today).map((asOf) =>
        offeringHeadroom({ offerings: [first, current], loans, candidate: second, asOf }),
      ),
    );

    assert.equal(forecast.limits.twelveMonths.status, 'ok');
    // On 1 January 2021 the first Emission counts with the 300,000 € it took in during 2020.
    assert.equal(headroom.byLimit.twelveMonths, 1_699_999.99);
  });
});

describe('offeringOutstanding', () => {
  it('sums the Einlagenstand of the Kredite of an Emission', () => {
    const loans = [
      loan({ id: 'a', offeringId: 'o1', paidIn: 8_000 }),
      loan({ id: 'b', offeringId: 'o1', paidIn: 0 }),
      loan({ id: 'c', offeringId: 'o2', paidIn: 5_000 }),
    ];

    assert.equal(offeringOutstanding('o1', loans), 8_000);
  });
});
