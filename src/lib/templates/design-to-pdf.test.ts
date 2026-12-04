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
const container = (id: string, layout: string) => ({
  type: 'Container',
  props: { id, layout, content: [text(`${id}-a`), text(`${id}-b`)] },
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

describe('renderDesignToPdfParts', () => {
  it('keeps a row of side-by-side columns on one page, but lets a vertical container break', () => {
    const { body } = renderDesignToPdfParts(
      {
        design: {
          root: { props: {} },
          content: [container('signatures', 'horizontal'), container('section', 'vertical')],
        },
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
});
