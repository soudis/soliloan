import 'server-only';

import { db } from '@/lib/db';
import { createLoanTemplateMutations } from './loan-template-mutations';

export const { upsertLoanTemplateUnsafe, deleteLoanTemplateUnsafe, markLoanTemplateAsDefaultUnsafe } =
  createLoanTemplateMutations(db);
