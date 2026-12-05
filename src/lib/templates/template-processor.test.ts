import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { processHtmlTemplate, processTemplate } from './template-processor';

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

  it('inserts values as they are into plain text such as subjects and file names', () => {
    assert.equal(
      processTemplate('{{offering.name}}', { offering: { name: 'Haus & Hof <Wien>' } }),
      'Haus & Hof <Wien>',
    );
  });
});

describe('processHtmlTemplate', () => {
  it('escapes values so they show as text, not HTML', () => {
    const data = { offering: { loanPurpose: 'Wohnungen < 60 m² & Gewerbe > 100 m² "Hof" <script>x</script>' } };
    assert.equal(
      processHtmlTemplate('<p>{{offering.loanPurpose}}</p>', data),
      '<p>Wohnungen &lt; 60 m² &amp; Gewerbe &gt; 100 m² &quot;Hof&quot; &lt;script&gt;x&lt;/script&gt;</p>',
    );
  });

  it('turns line breaks in a value into <br />', () => {
    assert.equal(
      processHtmlTemplate('<p>{{a.b}}</p>', { a: { b: 'Zeile 1\nZeile 2' } }),
      '<p>Zeile 1<br />Zeile 2</p>',
    );
  });

  it('escapes values inside loops too', () => {
    assert.equal(processHtmlTemplate('{{#items}}[{{name}}]{{/items}}', { items: [{ name: 'a<b' }] }), '[a&lt;b]');
  });
});
