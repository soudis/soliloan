import 'server-only';

import { db } from '@/lib/db';
import { checkLoanTerms, type LoanTerms, type LoanTermsField, toLoanTerms } from './loan-template-rules';

export type LoanTemplateFieldErrors = Partial<Record<LoanTermsField | 'loanTemplateId', string>>;

/**
 * Checks a Kredit against the Kreditvorlage it is created from or switched to (ADR 0016). The
 * Kreditvorlage must belong to `configurationId`, the configuration of the Kredit's project, which
 * the caller has checked access to. Returns field errors, or null when the Kredit fits or has no
 * Kreditvorlage.
 */
export async function checkLoanTemplateUnsafe(
  configurationId: string,
  loanTemplateId: string | null | undefined,
  data: { [K in LoanTermsField]?: LoanTerms[K] | undefined },
): Promise<LoanTemplateFieldErrors | null> {
  if (!loanTemplateId) return null;

  const template = await db.loanTemplate.findFirst({ where: { id: loanTemplateId, configurationId } });
  if (!template) return { loanTemplateId: 'error.loanTemplate.notFound' };

  const issues = checkLoanTerms(toLoanTerms(data), template);
  if (issues.length === 0) return null;
  return Object.fromEntries(issues.map((issue) => [issue.field, issue.message]));
}
