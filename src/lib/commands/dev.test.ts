import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { envForNextDev, parse } from './dev';

describe('dev', () => {
  it('passes next arguments through', () => {
    assert.deepEqual(parse(['--port', '3001']), { nextArgs: ['--port', '3001'] });
  });

  it('drops NODE_ENV when the env file is not development', () => {
    const source: NodeJS.ProcessEnv = { NODE_ENV: 'production', DATABASE_URL: 'postgres://local' };
    const prepared = envForNextDev(source);
    assert.equal(prepared.ignoredNodeEnv, 'production');
    assert.equal(prepared.env.NODE_ENV, undefined);
    assert.equal(prepared.env.DATABASE_URL, 'postgres://local');
    assert.equal(source.NODE_ENV, 'production');
  });

  it('keeps NODE_ENV=development', () => {
    const prepared = envForNextDev({ NODE_ENV: 'development' } as NodeJS.ProcessEnv);
    assert.equal(prepared.ignoredNodeEnv, null);
    assert.equal(prepared.env.NODE_ENV, 'development');
  });
});
