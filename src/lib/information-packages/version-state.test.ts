import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isVersionFrozen, versionPhase, versionValidOn } from './version-state';

const day = (iso: string) => new Date(`${iso}T12:00:00`);

describe('versionPhase', () => {
  it('moves from Entwurf to Geprüft to gültig', () => {
    assert.equal(versionPhase({ auditedAt: null, validFrom: null }), 'draft');
    assert.equal(versionPhase({ auditedAt: day('2026-01-02'), validFrom: null }), 'audited');
    assert.equal(versionPhase({ auditedAt: day('2026-01-02'), validFrom: day('2026-01-05') }), 'valid');
  });

  it('freezes a version once it has a "gültig ab" date', () => {
    assert.equal(isVersionFrozen({ validFrom: null }), false);
    assert.equal(isVersionFrozen({ validFrom: day('2026-01-05') }), true);
  });
});

describe('versionValidOn', () => {
  const versions = [
    { id: 'v1', number: 1, validFrom: day('2024-03-01') },
    { id: 'v2', number: 2, validFrom: day('2025-06-01') },
    { id: 'draft', number: 3, validFrom: null },
  ];

  it('picks the latest version valid on the day', () => {
    assert.equal(versionValidOn(versions, day('2025-01-01'))?.id, 'v1');
    assert.equal(versionValidOn(versions, day('2025-06-01'))?.id, 'v2');
    assert.equal(versionValidOn(versions, day('2026-01-01'))?.id, 'v2');
  });

  it('returns null before the first version and ignores drafts', () => {
    assert.equal(versionValidOn(versions, day('2024-01-01')), null);
  });
});
