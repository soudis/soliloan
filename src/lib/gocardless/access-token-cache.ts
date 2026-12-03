/** Renew this long before GoCardless's stated expiry, so a token never runs out mid-request. */
const RENEW_MARGIN_MS = 60_000;

type TokenResponse = { access: string; access_expires: number };

/**
 * Keeps one GoCardless access token in memory and hands it to every call until shortly before it
 * expires. GoCardless rate-limits `POST /token/new/`, so fetching a token per call fails under
 * normal use. Concurrent callers share one pending request; a failed request is not kept.
 * The token lives only in this process: it is never stored.
 */
export function createAccessTokenCache(fetchToken: () => Promise<TokenResponse>, now: () => number = Date.now) {
  let cached: { token: string; renewAt: number } | null = null;
  let pending: Promise<string> | null = null;

  return {
    get(): Promise<string> {
      if (cached && now() < cached.renewAt) {
        return Promise.resolve(cached.token);
      }
      if (!pending) {
        pending = fetchToken()
          .then((response) => {
            cached = {
              token: response.access,
              renewAt: now() + response.access_expires * 1000 - RENEW_MARGIN_MS,
            };
            return response.access;
          })
          .finally(() => {
            pending = null;
          });
      }
      return pending;
    },
  };
}
