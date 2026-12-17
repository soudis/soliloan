import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SYSTEM_TEMPLATE_CATALOG, systemTemplateCatalogEntry } from './system-template-catalog';
import {
  parseProjectTemplateFile,
  parseSystemTemplateDesign,
  planProjectTemplateImport,
  planSystemTemplateImport,
  projectTemplateExportNames,
  projectTemplateWriteData,
  resolveTemplateDestination,
  serializeProjectTemplateFile,
  serializeSystemTemplateDesign,
  systemTemplateCreateData,
} from './template-exchange';

const documentTemplate = {
  name: 'Kontomitteilung',
  description: 'Jährliche Mitteilung',
  type: 'DOCUMENT' as const,
  dataset: 'LENDER_YEARLY' as const,
  subjectOrFilename: 'Kontomitteilung {{year}}',
  designJson: { root: { props: {} }, content: [{ type: 'Text', props: { text: 'Hallo' } }] },
  htmlContent: '<p>Hallo</p>',
  isPublic: true,
  systemKey: 'yearly-account-notification',
};

function projectFile(
  overrides: Partial<{
    name: string;
    description: string | null;
    type: 'EMAIL' | 'DOCUMENT';
    dataset: 'USER' | 'LENDER' | 'LOAN' | 'TRANSACTION' | 'PROJECT' | 'PROJECT_YEARLY' | 'LENDER_YEARLY';
    subjectOrFilename: string | null;
    designJson: Record<string, unknown>;
    htmlContent: string | null;
    isPublic: boolean;
    systemKey: string | null;
  }> = {},
) {
  const parsed = parseProjectTemplateFile(
    JSON.parse(serializeProjectTemplateFile({ ...documentTemplate, ...overrides })),
  );
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.value;
}

describe('project template files', () => {
  it('round-trips the fields a project export needs, including html and systemKey', () => {
    assert.deepEqual(projectFile(), {
      format: 'soliloan-template',
      version: 1,
      name: 'Kontomitteilung',
      description: 'Jährliche Mitteilung',
      type: 'DOCUMENT',
      dataset: 'LENDER_YEARLY',
      subjectOrFilename: 'Kontomitteilung {{year}}',
      designJson: documentTemplate.designJson,
      htmlContent: '<p>Hallo</p>',
      isPublic: true,
      systemKey: 'yearly-account-notification',
    });
  });

  it('round-trips a template that is not a system copy', () => {
    const file = projectFile({ type: 'EMAIL', dataset: 'LENDER', isPublic: true, systemKey: null, htmlContent: null });
    assert.equal(file.systemKey, null);
    assert.equal(file.isPublic, false);
    assert.equal(file.htmlContent, null);
  });

  it('rejects an invalid systemKey, a bad design and an unknown version', () => {
    const file = JSON.parse(serializeProjectTemplateFile(documentTemplate)) as Record<string, unknown>;
    assert.equal(parseProjectTemplateFile({ ...file, systemKey: 'has space' }).ok, false);
    assert.equal(parseProjectTemplateFile({ ...file, systemKey: '' }).ok, false);
    assert.equal(parseProjectTemplateFile({ ...file, designJson: [] }).ok, false);
    assert.equal(parseProjectTemplateFile({ ...file, version: 2 }).ok, false);
    assert.equal(parseProjectTemplateFile('not json').ok, false);
  });
});

describe('project template import plan', () => {
  const rows = [
    { id: 'sys', name: 'Jährliche Kontomitteilung', systemKey: 'yearly-account-notification' },
    { id: 'custom', name: 'Willkommen', systemKey: null },
  ];

  it('updates a system copy by systemKey and another template by name', () => {
    const plan = planProjectTemplateImport(rows, [
      projectFile({ name: 'Kontomitteilung neu', systemKey: 'yearly-account-notification' }),
      projectFile({ name: 'Willkommen', systemKey: null, type: 'EMAIL', dataset: 'LENDER' }),
    ]);
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.deepEqual(
      plan.value.map((write) => (write.action === 'update' ? write.id : 'create')),
      ['sys', 'custom'],
    );
    assert.equal(plan.value[0]?.action === 'update' ? plan.value[0].file.name : '', 'Kontomitteilung neu');
  });

  it('creates a template that matches nothing and leaves unmatched rows out of the plan', () => {
    const plan = planProjectTemplateImport(rows, [projectFile({ name: 'Neu', systemKey: null })]);
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.equal(plan.value.length, 1);
    assert.equal(plan.value[0]?.action, 'create');
  });

  it('fails when a name matches more than one template', () => {
    const plan = planProjectTemplateImport(
      [
        { id: 'a', name: 'Willkommen', systemKey: null },
        { id: 'b', name: 'Willkommen', systemKey: null },
      ],
      [projectFile({ name: 'Willkommen', systemKey: null })],
    );
    assert.equal(plan.ok, false);
  });

  it('fails when systemKey and name point at different templates', () => {
    const plan = planProjectTemplateImport(rows, [
      projectFile({ name: 'Willkommen', systemKey: 'yearly-account-notification' }),
    ]);
    assert.equal(plan.ok, false);
  });

  it('fails when the systemKey is new but the name already belongs to a template', () => {
    const plan = planProjectTemplateImport(rows, [projectFile({ name: 'Willkommen', systemKey: 'other-key' })]);
    assert.equal(plan.ok, false);
  });

  it('fails when two files would write the same template or the same name', () => {
    const sameRow = planProjectTemplateImport(rows, [
      projectFile({ name: 'Willkommen', systemKey: null }),
      projectFile({ name: 'Willkommen', systemKey: null, description: 'Zweite Datei' }),
    ]);
    assert.equal(sameRow.ok, false);

    const sameName = planProjectTemplateImport(rows, [
      projectFile({ name: 'Neu', systemKey: null }),
      projectFile({ name: 'Neu', systemKey: 'other-key' }),
    ]);
    assert.equal(sameName.ok, false);
  });
});

describe('system template designs', () => {
  const designJson = { content: [{ type: 'Text' }] };

  it('round-trips design and subject', () => {
    const parsed = parseSystemTemplateDesign(
      JSON.parse(serializeSystemTemplateDesign({ designJson, subjectOrFilename: 'Betreff' })),
    );
    assert.deepEqual(parsed, { ok: true, value: { designJson, subjectOrFilename: 'Betreff' } });
  });

  it('accepts a legacy file that is only the design', () => {
    const parsed = parseSystemTemplateDesign(designJson);
    assert.deepEqual(parsed, { ok: true, value: { designJson, subjectOrFilename: null } });
  });

  it('rejects a design that is not an object', () => {
    assert.equal(parseSystemTemplateDesign({ designJson: [], subjectOrFilename: null }).ok, false);
    assert.equal(parseSystemTemplateDesign([]).ok, false);
    assert.equal(parseSystemTemplateDesign({ designJson, subjectOrFilename: 12 }).ok, false);
  });
});

describe('system template import plan', () => {
  const catalog = [{ systemKey: 'password-reset-email' }, { systemKey: 'defaultEmail' }];
  const design = { designJson: { content: [] }, subjectOrFilename: 'Neu' };

  it('updates an existing key and creates a catalog key that has no row', () => {
    const plan = planSystemTemplateImport(
      [{ id: 'row-1', systemKey: 'password-reset-email' }],
      [
        { systemKey: 'password-reset-email', ...design },
        { systemKey: 'defaultEmail', ...design, subjectOrFilename: null },
      ],
      catalog,
    );
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.deepEqual(plan.value.updates, [{ id: 'row-1', ...design }]);
    assert.deepEqual(plan.value.creates, [{ systemKey: 'defaultEmail', ...design, subjectOrFilename: null }]);
  });

  it('fails for a systemKey the catalog does not know and writes nothing', () => {
    const plan = planSystemTemplateImport(
      [{ id: 'row-1', systemKey: 'password-reset-email' }],
      [
        { systemKey: 'password-reset-email', ...design },
        { systemKey: 'not-in-seed', ...design },
      ],
      catalog,
    );
    assert.equal(plan.ok, false);
    if (plan.ok) return;
    assert.match(plan.message, /not-in-seed/);
  });

  it('fails when two files use the same systemKey', () => {
    const plan = planSystemTemplateImport(
      [],
      [
        { systemKey: 'defaultEmail', ...design },
        { systemKey: 'defaultEmail', ...design },
      ],
      catalog,
    );
    assert.equal(plan.ok, false);
  });

  it('does not plan a write for a row that has no file', () => {
    const plan = planSystemTemplateImport(
      [{ id: 'row-1', systemKey: 'password-reset-email' }],
      [{ systemKey: 'defaultEmail', ...design }],
      catalog,
    );
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.deepEqual(plan.value.updates, []);
    assert.equal(plan.value.creates.length, 1);
  });
});

describe('template exchange commands', () => {
  it('defaults the system destination and requires one for a project', () => {
    assert.equal(resolveTemplateDestination('system', null).ok, true);
    const project = resolveTemplateDestination('project', null);
    assert.equal(project.ok, false);
    const chosen = resolveTemplateDestination('project', 'tmp/templates');
    assert.deepEqual(chosen, { ok: true, value: 'tmp/templates' });
  });

  it('marks a system copy as a system template and leaves other templates as ordinary ones', () => {
    assert.equal(projectTemplateWriteData(projectFile()).isSystem, true);
    assert.equal(projectTemplateWriteData(projectFile()).systemKey, 'yearly-account-notification');
    assert.equal(projectTemplateWriteData(projectFile({ systemKey: null })).isSystem, false);
    assert.equal(projectTemplateWriteData(projectFile({ systemKey: null })).isGlobal, false);
  });

  it('names a system copy after its systemKey and keeps other names unique', () => {
    assert.deepEqual(
      projectTemplateExportNames([
        { id: '1', name: 'Jährliche Kontomitteilung', systemKey: 'yearly-account-notification' },
        { id: '2', name: 'Willkommen', systemKey: null },
        { id: '3', name: 'Willkommen', systemKey: null },
      ]),
      [
        { id: '1', fileName: 'yearly-account-notification.json' },
        { id: '2', fileName: 'Willkommen.json' },
        { id: '3', fileName: 'Willkommen-2.json' },
      ],
    );
  });

  it('creates a missing global system template from the seed catalog', () => {
    const entry = systemTemplateCatalogEntry('yearly-account-notification');
    assert.ok(entry);
    if (!entry) return;
    assert.equal(entry.isPublic, true);
    assert.deepEqual(systemTemplateCreateData(entry, { designJson: { content: [] }, subjectOrFilename: null }), {
      systemKey: 'yearly-account-notification',
      name: entry.name,
      description: entry.description,
      type: 'DOCUMENT',
      dataset: 'LENDER_YEARLY',
      designJson: { content: [] },
      subjectOrFilename: null,
      htmlContent: null,
      isGlobal: true,
      isSystem: true,
      isPublic: true,
    });
    assert.equal(
      SYSTEM_TEMPLATE_CATALOG.some((item) => item.systemKey === 'password-reset-email'),
      true,
    );
    assert.equal(systemTemplateCatalogEntry('not-a-key'), null);
  });
});
