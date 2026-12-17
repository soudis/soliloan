import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { commandSegmentsFromRelativePath, formatUsage, matchCommandPath, partitionAppArgv } from './registry';

describe('commandSegmentsFromRelativePath', () => {
  it('maps a flat file to one segment', () => {
    assert.deepEqual(commandSegmentsFromRelativePath('templates-export.ts'), ['templates-export']);
  });

  it('maps a subfolder to several segments', () => {
    assert.deepEqual(commandSegmentsFromRelativePath('templates/export.ts'), ['templates', 'export']);
  });

  it('skips tests and support modules', () => {
    assert.equal(commandSegmentsFromRelativePath('templates-export.test.ts'), null);
    assert.equal(commandSegmentsFromRelativePath('support/database.ts'), null);
    assert.equal(commandSegmentsFromRelativePath('_shared/args.ts'), null);
  });
});

describe('partitionAppArgv', () => {
  it('strips --env and leaves the command and its flags', () => {
    assert.deepEqual(partitionAppArgv(['templates-export', '--env', '.envs/other.env', '--destination', 'out']), {
      envFile: '.envs/other.env',
      help: false,
      positionals: ['templates-export'],
      flags: ['--destination', 'out'],
    });
  });

  it('treats --help as a flag rather than a command', () => {
    assert.deepEqual(partitionAppArgv(['--help']), {
      envFile: null,
      help: true,
      positionals: [],
      flags: [],
    });
  });

  it('rejects --env without a path', () => {
    assert.throws(() => partitionAppArgv(['templates-export', '--env']), /--env requires a path/);
  });
});

describe('matchCommandPath', () => {
  const commands = [['templates-export'], ['templates', 'export'], ['project-templates-export']] as const;

  it('matches a flat command', () => {
    assert.deepEqual(matchCommandPath(commands, ['templates-export']), {
      segments: ['templates-export'],
      rest: [],
    });
  });

  it('matches a nested command and keeps leftover positionals', () => {
    assert.deepEqual(matchCommandPath(commands, ['templates', 'export', 'extra']), {
      segments: ['templates', 'export'],
      rest: ['extra'],
    });
  });

  it('returns null when nothing matches', () => {
    assert.equal(matchCommandPath(commands, ['missing']), null);
  });
});

describe('formatUsage', () => {
  it('lists command names', () => {
    const usage = formatUsage([
      { segments: ['templates-export'], description: 'Export global templates.' },
      { segments: ['templates', 'export'], description: 'Export from a folder.' },
    ]);
    assert.match(usage, /pnpm app <command>/);
    assert.match(usage, /templates-export/);
    assert.match(usage, /templates export/);
  });
});
