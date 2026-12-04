import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { processTemplate } from './template-processor';

describe('processTemplate', () => {
  it('renders a known field without a value blank', () => {
    const data = { lender: { email: 'anna@example.org', telNo: null } };
    assert.equal(
      processTemplate('E-Mail: {{lender.email}} · Telefon: {{lender.telNo}}', data),
      'E-Mail: anna@example.org · Telefon: ',
    );
  });

  it('keeps the tag of an unknown field visible', () => {
    assert.equal(
      processTemplate('[{{lender.unknownField}}]', { lender: { telNo: null } }),
      '[{{lender.unknownField}}]',
    );
  });
});
