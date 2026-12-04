import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type AltfgLoan,
  type AltfgOffering,
  computeAltfgTotals,
  evaluateAltfgLimits,
  forecastOfferingLimits,
  investorAmountInOffering,
  offeringIntake,
  pickOfferingForSignDate,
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
    balance: 10_000,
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
      loans: [loan({ id: 'k1', amount: 90_000, balance: 95_000 }), loan({ id: 'k2', amount: 40_000, balance: 40_000 })],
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
      loans: [loan({ id: 'repaid', amount: 100_000, balance: 0 })],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.twelveMonths, 100_000);
    assert.equal(totals.outstanding, 0);
  });

  it('counts the Kontostand of closed Emissionen and leaves out Kredite older than seven years', () => {
    const totals = computeAltfgTotals({
      offerings: [offering({ id: 'o1', offerStart: day('2018-01-01'), offerEnd: day('2026-01-31') })],
      loans: [
        loan({ id: 'old', signDate: day('2019-01-15'), amount: 200_000, balance: 230_000 }),
        loan({ id: 'within', signDate: day('2019-07-01'), amount: 100_000, balance: 112_500 }),
      ],
      asOf: day('2026-06-01'),
    });

    assert.equal(totals.outstanding, 112_500);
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
      loan({ id: 'a', offeringId: 'o1', signDate: day('2019-03-01'), amount: 2_000_000, balance: 1_500_000 }),
      loan({ id: 'b', offeringId: 'o2', signDate: day('2021-03-01'), amount: 2_500_000, balance: 2_500_000 }),
    ];
    const planned = offering({ id: 'o3', offerStart: day('2023-09-01'), maximumAmount: 1_300_000 });

    const forecast = forecastOfferingLimits({ offerings, loans, candidate: planned, today: day('2023-08-01') });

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
      today: day('2026-06-01'),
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
      today: day('2026-06-01'),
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
