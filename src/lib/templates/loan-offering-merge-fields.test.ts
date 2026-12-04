import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loanOfferingMergeFields, rawLoanOfferingFields } from './loan-offering-merge-fields';
import { processTemplate } from './template-processor';

const day = (iso: string) => new Date(`${iso}T12:00:00`);

const offering = {
  number: 2,
  name: 'Hausprojekt 2026',
  offerStart: day('2026-01-01'),
  offerEnd: day('2026-12-31'),
  loanPurpose: 'Ankauf des Hauses\nund Sanierung',
  packageVersions: [
    { number: 1, validFrom: day('2026-01-01') },
    { number: 2, validFrom: day('2026-06-01') },
    { number: 3, validFrom: null },
  ],
};

describe('loanOfferingMergeFields', () => {
  it('names the Emission and the Infopaket-Version valid on the signing date', () => {
    const fields = loanOfferingMergeFields({ signDate: day('2026-05-31'), offering }, 'de');
    assert.equal(fields.offering.name, 'Hausprojekt 2026');
    assert.equal(fields.offering.number, '2');
    assert.equal(fields.offering.offerStart, '01.01.26');
    assert.equal(fields.offering.offerEndLong, '31. Dezember 2026');
    assert.equal(fields.informationPackage.versionNumber, '1');
    assert.equal(fields.informationPackage.validFromLong, '1. Januar 2026');

    const later = loanOfferingMergeFields({ signDate: day('2026-06-01'), offering }, 'de');
    assert.equal(later.informationPackage.versionNumber, '2');
  });

  it('fills the Verwendungszweck of the Emission, keeping its line breaks', () => {
    const loan = loanOfferingMergeFields({ signDate: day('2026-07-01'), offering }, 'de');
    assert.equal(
      processTemplate('Zweck: {{loan.offering.loanPurpose}}', { loan }),
      'Zweck: Ankauf des Hauses\nund Sanierung',
    );
    const noPurpose = loanOfferingMergeFields(
      { signDate: day('2026-07-01'), offering: { ...offering, loanPurpose: null } },
      'de',
    );
    assert.equal(noPurpose.offering.loanPurpose, '');
  });

  it('renders the tags blank for a Kredit without Emission or valid Infopaket-Version', () => {
    const none = loanOfferingMergeFields({ signDate: day('2026-05-31'), offering: null }, 'de');
    assert.equal(
      processTemplate(
        '[{{loan.offering.name}}|{{loan.offering.loanPurpose}}|{{loan.informationPackage.versionNumber}}]',
        {
          loan: none,
        },
      ),
      '[||]',
    );

    const beforeFirst = loanOfferingMergeFields({ signDate: day('2025-12-01'), offering }, 'de');
    assert.equal(beforeFirst.offering.name, 'Hausprojekt 2026');
    assert.equal(beforeFirst.informationPackage.versionNumber, '');
  });

  it('fills the nested merge tags of a template', () => {
    const loan = loanOfferingMergeFields({ signDate: day('2026-07-01'), offering }, 'de');
    assert.equal(
      processTemplate('Emission {{loan.offering.number}}, Version {{loan.informationPackage.versionNumber}}', {
        loan,
      }),
      'Emission 2, Version 2',
    );
  });
});

describe('rawLoanOfferingFields', () => {
  it('keeps numbers and dates typed for Bedingungen', () => {
    const raw = rawLoanOfferingFields({ signDate: day('2026-07-01'), offering });
    assert.equal(raw.offering.number, 2);
    assert.equal(raw.informationPackage.versionNumber, 2);
    assert.ok(raw.informationPackage.validFrom instanceof Date);
    assert.equal(rawLoanOfferingFields({ signDate: day('2026-07-01') }).offering.number, null);
  });
});
