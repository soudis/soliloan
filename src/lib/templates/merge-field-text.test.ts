import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addressLines, postalCodeWithCountry, terminationPeriodText, usesCompoundInterest } from './merge-field-text';

describe('terminationPeriodText', () => {
  it('writes numbers up to twelve as words, as contracts usually do', () => {
    assert.equal(terminationPeriodText(6, 'MONTHS'), 'sechs Monate');
    assert.equal(terminationPeriodText(1, 'MONTHS'), 'einen Monat');
    assert.equal(terminationPeriodText(1, 'YEARS'), 'ein Jahr');
    assert.equal(terminationPeriodText(2, 'YEARS'), 'zwei Jahre');
    assert.equal(terminationPeriodText(12, 'MONTHS'), 'zwölf Monate');
  });

  it('writes larger numbers as digits and is empty without a Kündigungsfrist', () => {
    assert.equal(terminationPeriodText(18, 'MONTHS'), '18 Monate');
    assert.equal(terminationPeriodText(null, 'MONTHS'), '');
    assert.equal(terminationPeriodText(3, null), '');
  });
});

describe('postalCodeWithCountry', () => {
  it('puts the country code before the postcode of a foreign address only', () => {
    assert.equal(postalCodeWithCountry('12345', 'DE', 'AT'), 'DE-12345');
    assert.equal(postalCodeWithCountry('1010', 'AT', 'AT'), '1010');
    assert.equal(postalCodeWithCountry('1010', null, 'AT'), '1010');
    assert.equal(postalCodeWithCountry('12345', 'DE', null), '12345');
    assert.equal(postalCodeWithCountry('', 'DE', 'AT'), '');
  });
});

describe('addressLines', () => {
  it('puts street, addition and place on their own lines and skips empty parts', () => {
    assert.equal(
      addressLines({ street: 'Hauptstraße 1', addon: 'Top 3', zip: '12345', place: 'Berlin', country: 'DE' }, 'AT'),
      'Hauptstraße 1\nTop 3\nDE-12345 Berlin',
    );
    assert.equal(
      addressLines({ street: 'Hauptplatz 2', addon: null, zip: '4020', place: 'Linz', country: 'AT' }, 'AT'),
      'Hauptplatz 2\n4020 Linz',
    );
  });
});

describe('usesCompoundInterest', () => {
  it('follows the Zinsmethode of the Kredit, or of the project when the Kredit has none', () => {
    assert.equal(usesCompoundInterest(null, 'ACT_365_COMPOUND'), true);
    assert.equal(usesCompoundInterest('E30_360_NOCOMPOUND', 'ACT_365_COMPOUND'), false);
    assert.equal(usesCompoundInterest('ACT_360_COMPOUND', 'ACT_365_NOCOMPOUND'), true);
    assert.equal(usesCompoundInterest(null, null), false);
  });
});
