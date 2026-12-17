import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appEnvPlan } from './app-env';

describe('appEnvPlan', () => {
  it('loads .env and the command file under .envs', () => {
    assert.deepEqual(appEnvPlan('templates-export', null), [
      { path: '.env', optional: true },
      { path: '.envs/templates-export.env', optional: true },
    ]);
  });

  it('uses --env instead of the command file and does not read scripts/', () => {
    const plan = appEnvPlan('copy-project', '.envs/copy-project.env');
    assert.deepEqual(plan, [
      { path: '.env', optional: true },
      { path: '.envs/copy-project.env', optional: false },
    ]);
    assert.equal(
      plan.some((file) => file.path.includes('scripts/')),
      false,
    );
  });
});
