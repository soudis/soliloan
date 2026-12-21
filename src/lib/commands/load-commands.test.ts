import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { loadAppCommands } from './load-commands';

const commandsRoot = dirname(fileURLToPath(import.meta.url));

describe('loadAppCommands', () => {
  it('loads the template commands and skips support modules', async () => {
    const commands = await loadAppCommands(commandsRoot);
    assert.deepEqual(commands.map((command) => command.segments.join(' ')).sort(), [
      'dashboard export-global-layout',
      'dev',
      'interest-methods list',
      'project backfill-migration',
      'project copy',
      'project download-migration',
      'project interest-method get',
      'project interest-method set',
      'project-templates-export',
      'project-templates-import',
      'templates-export',
      'templates-import',
    ]);
  });

  it('keeps process.exit out of command modules', async () => {
    const names = [
      'dev.ts',
      'interest-methods/list.ts',
      'project/interest-method/get.ts',
      'project/interest-method/set.ts',
      'project/copy.ts',
      'project/download-migration.ts',
      'project/backfill-migration.ts',
      'dashboard/export-global-layout.ts',
      'templates-export.ts',
      'templates-import.ts',
      'project-templates-export.ts',
      'project-templates-import.ts',
    ];
    for (const name of names) {
      const source = await readFile(resolve(commandsRoot, name), 'utf8');
      assert.equal(source.includes('process.exit'), false, name);
    }
  });
});
