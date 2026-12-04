import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkLoanAltfg, type LoanCheckInput, savingsPlanExceedsTwelveMonths } from './loan-altfg-checks';

const day = (iso: string) => new Date(`${iso}T12:00:00`);

function input(overrides: Partial<LoanCheckInput> = {}): LoanCheckInput {
  return {
    loan: { id: 'k1', lenderId: 'l1', signDate: day('2026-03-10'), amount: 3_000, investorDeclaration: false },
    offering: {
      id: 'o1',
      offerStart: day('2026-01-01'),
      offerEnd: null,
      regime: 'WITH_INFORMATION_PACKAGE',
      versions: [
        { id: 'v1', number: 1, validFrom: day('2026-01-01') },
        { id: 'v2', number: 2, validFrom: day('2026-03-01') },
      ],
    },
    proofs: [{ versionId: 'v2', deliveredAt: day('2026-03-05') }],
    lenderIsConsumer: true,
    lenderLoans: [],
    complianceFrom: null,
    ...overrides,
  };
}

describe('checkLoanAltfg', () => {
  it('finds nothing for a Kredit with a timely Zustellnachweis of the valid version', () => {
    assert.deepEqual(checkLoanAltfg(input()), []);
  });

  it('flags a Kredit without Emission', () => {
    assert.deepEqual(checkLoanAltfg(input({ offering: null })), ['withoutOffering']);
  });

  it('flags a signing date outside the offer period', () => {
    const base = input();
    const offering = base.offering ? { ...base.offering, offerEnd: day('2026-02-28') } : null;
    assert.ok(checkLoanAltfg({ ...base, offering }).includes('outsidePeriod'));
  });

  it('flags a missing, a late and an outdated Zustellnachweis', () => {
    assert.deepEqual(checkLoanAltfg(input({ proofs: [] })), ['missingProof']);
    assert.deepEqual(checkLoanAltfg(input({ proofs: [{ versionId: 'v2', deliveredAt: day('2026-03-11') }] })), [
      'lateProof',
    ]);
    assert.deepEqual(checkLoanAltfg(input({ proofs: [{ versionId: 'v1', deliveredAt: day('2026-03-05') }] })), [
      'outdatedProof',
    ]);
  });

  it('accepts delivery on the signing day and "Version unbekannt"', () => {
    assert.deepEqual(checkLoanAltfg(input({ proofs: [{ versionId: null, deliveredAt: day('2026-03-10') }] })), []);
  });

  it('skips the Zustellnachweis checks for an Emission without Infopaket', () => {
    const base = input({ proofs: [] });
    const offering = base.offering ? { ...base.offering, regime: 'WITHOUT_INFORMATION_PACKAGE' as const } : null;
    assert.deepEqual(checkLoanAltfg({ ...base, offering }), []);
  });

  it('asks for an Anlegererklärung once a Verbraucher*in passes €5,000 in the Emission within twelve months', () => {
    const lenderLoans = [{ id: 'k0', offeringId: 'o1', lenderId: 'l1', signDate: day('2026-02-01'), amount: 2_500 }];
    assert.deepEqual(checkLoanAltfg(input({ lenderLoans })), ['missingDeclaration']);
    assert.deepEqual(checkLoanAltfg(input({ lenderLoans, lenderIsConsumer: false })), []);
    const declared = input({ lenderLoans });
    assert.deepEqual(checkLoanAltfg({ ...declared, loan: { ...declared.loan, investorDeclaration: true } }), []);
  });

  it('gives no per-Kredit warnings before the "ab" date', () => {
    assert.deepEqual(checkLoanAltfg(input({ proofs: [], complianceFrom: day('2026-04-01') })), []);
  });
});

describe('savingsPlanExceedsTwelveMonths', () => {
  it('allows deposits up to twelve months after the signing date and rejects a later one', () => {
    const plan = { isSavingsContract: true, signDate: day('2026-01-15'), savingsFirstDepositDate: day('2026-01-15') };
    assert.equal(savingsPlanExceedsTwelveMonths({ ...plan, savingsDepositCount: 12 }), false);
    assert.equal(savingsPlanExceedsTwelveMonths({ ...plan, savingsDepositCount: 13 }), false);
    assert.equal(savingsPlanExceedsTwelveMonths({ ...plan, savingsDepositCount: 14 }), true);
  });

  it('ignores Kredite that are no Ansparvertrag', () => {
    assert.equal(
      savingsPlanExceedsTwelveMonths({
        isSavingsContract: false,
        signDate: day('2026-01-15'),
        savingsDepositCount: 40,
      }),
      false,
    );
  });
});
