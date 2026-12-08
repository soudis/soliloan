import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { withoutOverriddenSystemTemplates } from './system-template-overrides';

describe('withoutOverriddenSystemTemplates', () => {
  it('drops a global system template when the project has its own copy, and keeps templates without a systemKey', () => {
    const templates = [
      { id: 'global-contract', systemKey: 'loan-contract-altfg', projectId: null },
      { id: 'project-contract', systemKey: 'loan-contract-altfg', projectId: 'p1' },
      { id: 'global-custom', systemKey: null, projectId: null },
      { id: 'project-custom', systemKey: null, projectId: 'p1' },
      { id: 'global-other', systemKey: 'loan-contract-altfg-with-blocks', projectId: null },
    ];

    assert.deepEqual(
      withoutOverriddenSystemTemplates(templates).map((template) => template.id),
      ['project-contract', 'global-custom', 'project-custom', 'global-other'],
    );
  });
});
