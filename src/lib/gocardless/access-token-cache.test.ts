import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createAccessTokenCache } from './access-token-cache';

function fakeTokenSource(expiresInSeconds = 86_400) {
  let calls = 0;
  return {
    get calls() {
      return calls;
    },
    fetchToken: async () => {
      calls += 1;
      return { access: `token-${calls}`, access_expires: expiresInSeconds };
    },
  };
}

describe('createAccessTokenCache', () => {
  it('reuses one token for every GoCardless call until it nearly expires', async () => {
    let now = 0;
    const source = fakeTokenSource(3600);
    const cache = createAccessTokenCache(source.fetchToken, () => now);

    assert.equal(await cache.get(), 'token-1');
    now = 3_000_000; // 50 minutes later
    assert.equal(await cache.get(), 'token-1');
    assert.equal(source.calls, 1);
  });

  it('fetches a new token shortly before the old one expires', async () => {
    let now = 0;
    const source = fakeTokenSource(3600);
    const cache = createAccessTokenCache(source.fetchToken, () => now);

    await cache.get();
    now = 3_550_000; // less than a minute left
    assert.equal(await cache.get(), 'token-2');
  });

  it('asks GoCardless once when several calls need a token at the same time', async () => {
    const source = fakeTokenSource();
    const cache = createAccessTokenCache(source.fetchToken, () => 0);

    const tokens = await Promise.all([cache.get(), cache.get(), cache.get()]);
    assert.deepEqual(tokens, ['token-1', 'token-1', 'token-1']);
    assert.equal(source.calls, 1);
  });

  it('does not keep a failed token request, so the next call tries again', async () => {
    let fail = true;
    const cache = createAccessTokenCache(
      async () => {
        if (fail) {
          throw new Error('error.gocardless.tokenFailed');
        }
        return { access: 'token-ok', access_expires: 86_400 };
      },
      () => 0,
    );

    await assert.rejects(cache.get(), /tokenFailed/);
    fail = false;
    assert.equal(await cache.get(), 'token-ok');
  });
});
