import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { getDefaultSystemLinkMergeData, withSystemMergeData } from './system-merge-links';

describe('system links in merge data', () => {
  const previousUrl = process.env.SOLILOAN_URL;

  beforeEach(() => {
    process.env.SOLILOAN_URL = 'https://app.example.org/';
  });

  afterEach(() => {
    process.env.SOLILOAN_URL = previousUrl;
  });

  it('links a Kredit to its page in the lender view', () => {
    const links = getDefaultSystemLinkMergeData({ locale: 'de', loanId: 'loan 1' });
    assert.equal(links.loanLink, 'https://app.example.org/de/my-loans?loanId=loan%201');
  });

  it('falls back to the lender view without a Kredit', () => {
    const links = getDefaultSystemLinkMergeData({ locale: 'de' });
    assert.equal(links.loanLink, 'https://app.example.org/de/my-loans');
    assert.equal(links.lenderLink, 'https://app.example.org/de/my-loans');
  });

  it('links to the Account request page with the project and the email in the fragment', () => {
    const links = getDefaultSystemLinkMergeData({
      locale: 'de',
      projectId: 'p1',
      lenderEmail: 'a+b@example.org',
    });
    assert.equal(
      links.accountRequestLink,
      'https://app.example.org/de/auth/request-access?projectId=p1#email=a%2Bb%40example.org',
    );
  });

  it('leaves the query and the fragment out when project or email are missing', () => {
    const links = getDefaultSystemLinkMergeData({ locale: 'de', lenderEmail: '  ' });
    assert.equal(links.accountRequestLink, 'https://app.example.org/de/auth/request-access');
  });

  it('keeps system values the caller already set', () => {
    const data = withSystemMergeData({ system: { loanLink: 'custom' } }, { locale: 'de', loanId: 'l1' });
    const system = data.system as Record<string, string>;
    assert.equal(system.loanLink, 'custom');
    assert.equal(system.lenderLink, 'https://app.example.org/de/my-loans');
  });
});
