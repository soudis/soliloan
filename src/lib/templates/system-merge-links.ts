/**
 * App base URL for merge tags and emails. Prefer server `SOLILOAN_URL`, then public env for preview.
 */
export function getAppBaseUrl(): string {
  const raw = process.env.SOLILOAN_URL ?? process.env.NEXT_PUBLIC_SOLILOAN_URL ?? '';
  return raw.replace(/\/+$/, '');
}

/** What the `{{system.*}}` links point at: the record a template is rendered for. */
export type SystemLinkContext = {
  locale?: string | null;
  loanId?: string | null;
  projectId?: string | null;
  /** Prefills the Account request page; carried in the URL fragment so it never reaches a server log. */
  lenderEmail?: string | null;
};

function localePrefix(locale?: string | null) {
  return locale?.trim().split('-')[0] || 'de';
}

/** Links for `{{system.projectLink}}`, `{{system.loanLink}}`, etc. */
export function getDefaultSystemLinkMergeData(context: SystemLinkContext = {}): {
  projectLink: string;
  lenderLink: string;
  loanLink: string;
  accountLink: string;
  accountRequestLink: string;
} {
  const base = getAppBaseUrl() || '#';
  const app = `${base}/${localePrefix(context.locale)}`;
  const lenderLink = `${app}/my-loans`;

  const projectQuery = context.projectId ? `?projectId=${encodeURIComponent(context.projectId)}` : '';
  const email = context.lenderEmail?.trim();
  const emailFragment = email ? `#email=${encodeURIComponent(email)}` : '';

  return {
    projectLink: base,
    lenderLink,
    loanLink: context.loanId ? `${lenderLink}?loanId=${encodeURIComponent(context.loanId)}` : lenderLink,
    accountLink: `${app}/account`,
    accountRequestLink: `${app}/auth/request-access${projectQuery}${emailFragment}`,
  };
}

export function withSystemMergeData<T extends Record<string, unknown>>(data: T, context?: SystemLinkContext): T {
  const links = getDefaultSystemLinkMergeData(context);
  const existing =
    data.system && typeof data.system === 'object' && data.system !== null
      ? (data.system as Record<string, unknown>)
      : {};
  return {
    ...data,
    system: {
      ...links,
      ...existing,
    },
  } as T;
}
