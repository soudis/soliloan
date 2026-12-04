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
