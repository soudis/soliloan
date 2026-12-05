import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React from 'react';

import { type PdfComponents, renderDesignToPdfParts } from './design-to-pdf';

const stub = (name: string) => {
  const component = (props: { children?: React.ReactNode }) => props.children ?? null;
  component.displayName = name;
  return component;
};
const components: PdfComponents = {
  Document: stub('Document'),
  Page: stub('Page'),
  View: stub('View'),
  Text: stub('Text'),
  Image: stub('Image'),
};

const text = (id: string) => ({ type: 'Text', props: { id, text: `<p>${id}</p>` } });
/** A design whose page Body holds the given blocks, as every real template has. */
const designOf = (...blocks: unknown[]) => ({
  root: { props: {} },
  content: [{ type: 'Body', props: { id: 'page-body', layout: 'vertical', content: blocks } }],
});

const container = (id: string, layout: string, extra: Record<string, unknown> = {}, texts = 2) => ({
  type: 'Container',
  props: { id, layout, ...extra, content: Array.from({ length: texts }, (_, i) => text(`${id}-${i}`)) },
});

/** The react-pdf View elements of the body, keyed by their React key. */
function viewsByKey(node: React.ReactNode, found = new Map<string, React.ReactElement>()) {
  React.Children.forEach(node, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === components.View && child.key) found.set(String(child.key), child);
    viewsByKey((child.props as { children?: React.ReactNode }).children, found);
  });
  return found;
}

/** All text of the rendered body, in order. */
function textOf(node: React.ReactNode): string {
  let out = '';
  React.Children.forEach(node, (child) => {
    if (typeof child === 'string' || typeof child === 'number') out += String(child);
    else if (React.isValidElement(child)) out += textOf((child.props as { children?: React.ReactNode }).children);
  });
  return out;
}

describe('renderDesignToPdfParts', () => {
  it('prints a merge value with < > & as text, not as markup', () => {
    const tagged =
      '<p>Zweck: <span data-merge-tag="loan.offering.loanPurpose" class="merge-tag-pill">{{Emission: Verwendungszweck}}</span></p>';
    const { body } = renderDesignToPdfParts(
      {
        design: { root: { props: {} }, content: [{ type: 'Text', props: { id: 't', text: tagged } }] },
        sampleData: { loan: { offering: { loanPurpose: 'Wohnungen < 60 m² & Gewerbe > 100 m², <b>nicht fett</b>' } } },
      },
      components,
    );
    assert.equal(textOf(body), 'Zweck: Wohnungen < 60 m² & Gewerbe > 100 m², <b>nicht fett</b>\n');
  });

  it('keeps a row of side-by-side columns on one page, but lets a vertical container break', () => {
    const { body } = renderDesignToPdfParts(
      {
        design: designOf(container('signatures', 'horizontal'), container('section', 'vertical')),
      },
      components,
    );
    const views = viewsByKey(body);
    const wrapOf = (key: string) => {
      const view = views.get(key);
      assert.ok(view, `no View with key ${key}`);
      return (view.props as { wrap?: boolean }).wrap;
    };
    assert.equal(wrapOf('signatures'), false);
    assert.equal(wrapOf('section'), undefined);
  });

  it('keeps a container with "keepTogether" on one page, and lets rows taller than a third of a page break', () => {
    const { body } = renderDesignToPdfParts(
      {
        design: designOf(
          container('box', 'vertical', { keepTogether: true }),
          {
            type: 'Container',
            props: {
              id: 'tallRow',
              layout: 'horizontal',
              content: [{ type: 'Text', props: { id: 'long', text: '<p>Zeile</p>'.repeat(60) } }, text('right')],
            },
          },
          container('tallBox', 'vertical', { keepTogether: true }, 120),
        ),
      },
      components,
    );
    const views = viewsByKey(body);
    const wrapOf = (key: string) => (views.get(key)?.props as { wrap?: boolean } | undefined)?.wrap;
    assert.ok(views.has('box') && views.has('tallRow') && views.has('tallBox'));
    assert.equal(wrapOf('box'), false);
    // Taller than the page allows: react-pdf would cut it off, so it may break.
    assert.equal(wrapOf('tallRow'), undefined);
    assert.equal(wrapOf('tallBox'), undefined);
  });
});

describe('renderDesignToPdfParts: contract forms', () => {
  const withForm = {
    ...components,
    TextInput: stub('TextInput'),
    Checkbox: stub('Checkbox'),
  };

  /** All elements of one component type in the rendered body. */
  function elementsOf(node: React.ReactNode, type: unknown, found: React.ReactElement[] = []) {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === type) found.push(child);
      elementsOf((child.props as { children?: React.ReactNode }).children, type, found);
    });
    return found;
  }

  const formField = (id: string, mergeTag: string, label: string) => ({
    type: 'FormField',
    props: { id, mergeTag, label, fontSize: 12 },
  });

  it('prints a known value of a Formularfeld, and a fillable field with its hint for an unknown one', () => {
    const { body } = renderDesignToPdfParts(
      {
        design: designOf(
          formField('name', 'lender.fullName', 'Name'),
          formField('amount', 'loan.amount', 'Kreditbetrag'),
        ),
        sampleData: {
          lender: { fullName: 'Anna Huber' },
          loan: { amount: '_______________' },
          __contractForm: { unknownFields: ['loan.amount'], hints: { 'loan.amount': '500,00 € bis 50.000,00 €' } },
        },
      },
      withForm,
    );

    const inputs = elementsOf(body, withForm.TextInput);
    assert.equal(inputs.length, 1);
    assert.match((inputs[0].props as { name: string }).name, /^loan_amount_\d+$/);
    assert.ok(textOf(body).includes('Anna Huber'));
    assert.ok(textOf(body).includes('500,00 € bis 50.000,00 €'));
  });

  it('makes an empty value of a saved Kredit fillable too', () => {
    const { body } = renderDesignToPdfParts(
      { design: designOf(formField('phone', 'lender.telNo', 'Telefon')), sampleData: { lender: { telNo: '' } } },
      withForm,
    );

    assert.equal(elementsOf(body, withForm.TextInput).length, 1);
  });

  it('prints every variant of a Bedingung on an unknown value with a checkbox, and none in a normal print', () => {
    const variant = (id: string, value: string) => ({
      type: 'Text',
      props: {
        id,
        text: `<p>${id}</p>`,
        showIf: [{ id: `${id}-rule`, field: 'loan.terminationType', type: 'select', value: { operator: 'eq', value } }],
      },
    });
    const design = designOf(variant('Kündigung', 'TERMINATION'), variant('Laufzeitende', 'ENDDATE'));

    const form = renderDesignToPdfParts(
      { design, sampleData: { __contractForm: { unknownFields: ['loan.terminationType'], hints: {} } } },
      withForm,
    );
    const saved = renderDesignToPdfParts(
      { design, sampleData: { __raw: { loan: { terminationType: 'ENDDATE' } } } },
      withForm,
    );

    assert.equal(elementsOf(form.body, withForm.Checkbox).length, 2);
    assert.ok(textOf(form.body).includes('Kündigung') && textOf(form.body).includes('Laufzeitende'));
    assert.equal(elementsOf(saved.body, withForm.Checkbox).length, 0);
  });

  it('lets a variant taller than a page break across pages', () => {
    const tall = {
      type: 'Container',
      props: {
        id: 'tall',
        layout: 'vertical',
        showIf: [
          { id: 'rule', field: 'loan.terminationType', type: 'select', value: { operator: 'eq', value: 'DURATION' } },
        ],
        content: Array.from({ length: 80 }, (_, i) => text(`tall-${i}`)),
      },
    };
    const short = { ...tall, props: { ...tall.props, id: 'short', content: [text('short-0')] } };

    const { body } = renderDesignToPdfParts(
      {
        design: designOf(tall, short),
        sampleData: { __contractForm: { unknownFields: ['loan.terminationType'], hints: {} } },
      },
      withForm,
    );
    const views = viewsByKey(body);
    const wrapOf = (key: string) => (views.get(key)?.props as { wrap?: boolean } | undefined)?.wrap;

    assert.ok(views.has('tall') && views.has('short'));
    assert.notEqual(wrapOf('tall'), false);
    assert.equal(wrapOf('short'), false);
  });

  it('prints a Formularfeld in the page header as text, since the header repeats on every page', () => {
    const design = {
      root: { props: {} },
      content: [
        { type: 'PageHeader', props: { id: 'header', content: [formField('nr', 'loan.loanNumber', 'Kredit Nr.')] } },
        { type: 'Body', props: { id: 'page-body', layout: 'vertical', content: [text('body')] } },
      ],
    };
    const { header } = renderDesignToPdfParts(
      {
        design,
        sampleData: {
          loan: { loanNumber: '_______________' },
          __contractForm: { unknownFields: ['loan.loanNumber'], hints: {} },
        },
      },
      withForm,
    );

    assert.equal(elementsOf(header, withForm.TextInput).length, 0);
    assert.ok(textOf(header).includes('_______________'));
  });
});

describe('renderDesignToPdfParts: checkbox Formularfeld', () => {
  it('prints a box to tick in front of its text, in every print', () => {
    const withForm = { ...components, TextInput: stub('TextInput'), Checkbox: stub('Checkbox') };
    const { body } = renderDesignToPdfParts(
      {
        design: designOf({
          type: 'FormField',
          props: { id: 'ground', kind: 'checkbox', label: 'höchstens 10 % meines Finanzanlagevermögens', fontSize: 12 },
        }),
        sampleData: {},
      },
      withForm,
    );
    let boxes = 0;
    const walk = (node: React.ReactNode) =>
      React.Children.forEach(node, (child) => {
        if (!React.isValidElement(child)) return;
        if (child.type === withForm.Checkbox) boxes += 1;
        walk((child.props as { children?: React.ReactNode }).children);
      });
    walk(body);

    assert.equal(boxes, 1);
    assert.ok(textOf(body).includes('höchstens 10 % meines Finanzanlagevermögens'));
  });
});
