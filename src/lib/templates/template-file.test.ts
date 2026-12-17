import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseTemplateFile,
  serializeTemplateFile,
  templateFileCreateData,
  templateFileDownloadName,
} from './template-file';

const documentTemplate = {
  name: 'Kontomitteilung',
  description: 'Jährliche Mitteilung',
  type: 'DOCUMENT' as const,
  dataset: 'LENDER_YEARLY' as const,
  subjectOrFilename: 'Kontomitteilung {{year}}',
  designJson: { root: { props: {} }, content: [{ type: 'Text', props: { text: 'Hallo' } }] },
  htmlContent: '<p>Hallo</p>',
  isPublic: true,
};

function parsedFile() {
  const parsed = parseTemplateFile(JSON.parse(serializeTemplateFile(documentTemplate)));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) {
    throw new Error('expected a valid template file');
  }
  return parsed.file;
}

describe('template file', () => {
  it('round-trips type, dataset, name and content', () => {
    assert.deepEqual(parsedFile(), {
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
    });
  });

  it('stores isPublic false for an email', () => {
    const parsed = parseTemplateFile(
      JSON.parse(
        serializeTemplateFile({
          ...documentTemplate,
          type: 'EMAIL',
          dataset: 'LENDER',
          isPublic: true,
        }),
      ),
    );

    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.file.type, 'EMAIL');
    assert.equal(parsed.file.isPublic, false);
  });

  it('rejects a checked-in system design file', () => {
    assert.equal(
      parseTemplateFile({
        designJson: { content: [] },
        subjectOrFilename: 'Betreff',
      }).ok,
      false,
    );
  });

  it('rejects a file that sets system fields', () => {
    const file = JSON.parse(serializeTemplateFile(documentTemplate)) as Record<string, unknown>;
    assert.equal(parseTemplateFile({ ...file, isSystem: true, systemKey: 'defaultEmail' }).ok, false);
  });

  it('rejects an unknown version, a bad design and an empty name', () => {
    const file = JSON.parse(serializeTemplateFile(documentTemplate)) as Record<string, unknown>;
    assert.equal(parseTemplateFile({ ...file, version: 2 }).ok, false);
    assert.equal(parseTemplateFile({ ...file, designJson: [] }).ok, false);
    assert.equal(parseTemplateFile({ ...file, designJson: null }).ok, false);
    assert.equal(parseTemplateFile({ ...file, name: '   ' }).ok, false);
    assert.equal(parseTemplateFile('not json').ok, false);
  });

  it('fills omitted optional fields', () => {
    const file = JSON.parse(serializeTemplateFile(documentTemplate)) as Record<string, unknown>;
    delete file.description;
    delete file.subjectOrFilename;
    delete file.htmlContent;
    delete file.isPublic;

    const parsed = parseTemplateFile(file);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.file.description, null);
    assert.equal(parsed.file.subjectOrFilename, null);
    assert.equal(parsed.file.htmlContent, null);
    assert.equal(parsed.file.isPublic, false);
  });

  it('creates a project Vorlage and never a Systemvorlage', () => {
    const data = templateFileCreateData(parsedFile(), { projectId: 'project-1' });
    assert.equal(data.isGlobal, false);
    assert.equal(data.projectId, 'project-1');
    assert.equal(data.isSystem, false);
    assert.equal(data.systemKey, null);
    assert.equal(data.name, 'Kontomitteilung');
    assert.equal(data.type, 'DOCUMENT');
    assert.equal(data.dataset, 'LENDER_YEARLY');
  });

  it('creates a global Vorlage for the admin list', () => {
    const data = templateFileCreateData(parsedFile(), { global: true });
    assert.equal(data.isGlobal, true);
    assert.equal(data.projectId, null);
    assert.equal(data.isSystem, false);
  });

  it('names the download after the Vorlage', () => {
    assert.equal(templateFileDownloadName('Kontomitteilung'), 'Kontomitteilung.json');
    assert.equal(templateFileDownloadName('a/b'), 'a_b.json');
  });
});
