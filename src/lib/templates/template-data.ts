import {
  type DurationType,
  type InterestMethod,
  type InvestorDeclarationForm,
  Prisma,
  type TemplateDataset,
  type Transaction,
  TransactionType,
} from '@prisma/client';
import { createTranslator } from 'next-intl';

import { calculateLenderFields } from '@/lib/calculations/lender-calculations';
import { calculateLoanFields, calculateLoanPerYear } from '@/lib/calculations/loan-calculations';
import { db } from '@/lib/db';
import { sampleForumDigestMergeData } from '@/lib/help/forum-digest-data';
import { resolveSavingsFirstDepositDate, resolveSavingsLastDepositDate } from '@/lib/loans/savings-contract';
import {
  lenderFilesRelation,
  lenderNotesRelation,
  loanFilesRelation,
  loanNotesRelation,
} from '@/lib/prisma/notes-files-relations';
import { payoutAsOfDate } from '@/lib/processes/yearly-interest';
import { getSoliloanProjectName } from '@/lib/project-name';
import {
  BLANK_LINE,
  blankScope,
  loanTemplateFormValues,
  scopeTags,
  withContractForm,
} from '@/lib/templates/contract-form';
import {
  loanOfferingMergeFields,
  loanOfferingTemplateInclude,
  rawLoanOfferingFields,
} from '@/lib/templates/loan-offering-merge-fields';
import { type SystemLinkContext, withSystemMergeData } from '@/lib/templates/system-merge-links';
import { withTemplateRaw } from '@/lib/templates/template-condition';
import {
  type RawLoanDates,
  formatLoanTotalRuntimeMergeValue,
  rawLenderFields,
  rawLoanFields,
  rawNoteScope,
  rawTransactionFields,
  rawTransactionScope,
  rawYearlyFields,
  readAdditionalFieldConfigs,
} from '@/lib/templates/template-raw-scope';
import { formatCurrency, formatDateLong, formatDateShort, formatPercentage, getLenderName } from '@/lib/utils';
import { parseAdditionalFields } from '@/lib/utils/additional-fields';
import { sortTransactions } from '@/lib/utils/sorters';
import deDashboardMessages from '@/messages/de/dashboard.json';
import type { CalculationOptions } from '@/types/calculation';
import type { LenderWithRelations } from '@/types/lenders';
import type { LoanWithRelations } from '@/types/loans';
import { interestPaymentTypeLabel, investorDeclarationFormLabel } from './interest-payment-type-label';
import { addressLines, periodText, postalCodeWithCountry, usesCompoundInterest } from './merge-field-text';

/** Options for template rendering (e.g. reporting year for `LENDER_YEARLY`). */
export type TemplateDataOptions = {
  year?: number;
};

const isDeLocale = (locale: string) => locale === 'de' || locale.startsWith('de-');

/** Display labels for `transaction.type` in templates (merge tags, PDF, email). */
const TRANSACTION_TYPE_LABELS_DE: Record<string, string> = {
  INTEREST: 'Zinsertrag',
  DEPOSIT: 'Einzahlung',
  WITHDRAWAL: 'Teilrückzahlung',
  TERMINATION: 'Rückzahlung',
  INTERESTPAYMENT: 'Zinsauszahlung',
  NOTRECLAIMEDPARTIAL: 'Teilerlassung',
  NOTRECLAIMED: 'Erlassung',
  INTERESTCARRYOVER: 'Zinsübertrag',
  YEAR_OPENING_BALANCE: 'Kontostand Jahresbeginn',
  YEAR_CLOSING_BALANCE: 'Kontostand Jahresende',
};

const TRANSACTION_TYPE_LABELS_EN: Record<string, string> = {
  INTEREST: 'Interest',
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
  TERMINATION: 'Repayment',
  INTERESTPAYMENT: 'Interest payment',
  NOTRECLAIMEDPARTIAL: 'Partial write-off',
  NOTRECLAIMED: 'Write-off',
  INTERESTCARRYOVER: 'Interest carried over',
  YEAR_OPENING_BALANCE: 'Opening balance',
  YEAR_CLOSING_BALANCE: 'Closing balance',
};

const PAYMENT_TYPE_LABELS_DE: Record<string, string> = {
  BANK: 'Banküberweisung',
  CASH: 'Bar',
  OTHER: 'Sonstiges',
};

const PAYMENT_TYPE_LABELS_EN: Record<string, string> = {
  BANK: 'Bank transfer',
  CASH: 'Cash',
  OTHER: 'Other',
};

function transactionTypeLabel(type: string | undefined, locale: string): string {
  if (!type) return '';
  const map = isDeLocale(locale) ? TRANSACTION_TYPE_LABELS_DE : TRANSACTION_TYPE_LABELS_EN;
  return map[type] ?? type;
}

function paymentTypeLabel(paymentType: string | undefined, locale: string): string {
  if (!paymentType) return '';
  const map = isDeLocale(locale) ? PAYMENT_TYPE_LABELS_DE : PAYMENT_TYPE_LABELS_EN;
  return map[paymentType] ?? paymentType;
}

const lenderTemplateInclude = {
  project: {
    include: {
      configuration: {
        select: {
          interestMethod: true,
          country: true,
          interestChangeoverYear: true,
          lenderAdditionalFields: true,
          loanAdditionalFields: true,
          altfgDefaultDeclarationForm: true,
        },
      },
    },
  },
  loans: {
    include: {
      transactions: true,
      notes: loanNotesRelation,
      files: loanFilesRelation,
      offering: loanOfferingTemplateInclude,
    },
  },
  user: {
    select: {
      id: true,
      email: true,
      name: true,
      lastLogin: true,
      lastInvited: true,
    },
  },
  notes: lenderNotesRelation,
  files: lenderFilesRelation,
} satisfies Prisma.LenderInclude;

const loanTemplateInclude = {
  lender: {
    include: {
      project: {
        include: {
          configuration: {
            select: {
              interestMethod: true,
              country: true,
              interestChangeoverYear: true,
              lenderAdditionalFields: true,
              loanAdditionalFields: true,
              altfgDefaultDeclarationForm: true,
            },
          },
        },
      },
      loans: {
        include: {
          transactions: true,
          notes: loanNotesRelation,
          files: loanFilesRelation,
        },
      },
      notes: lenderNotesRelation,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          lastLogin: true,
          lastInvited: true,
        },
      },
      files: lenderFilesRelation,
    },
  },
  transactions: true,
  notes: loanNotesRelation,
  files: loanFilesRelation,
  offering: loanOfferingTemplateInclude,
} satisfies Prisma.LoanInclude;

function getPlatformData() {
  return {
    name: getSoliloanProjectName(),
  };
}

function getMiscMergeTagValues(now: Date, locale: string) {
  return {
    dateShort: formatDateShort(now, locale),
    dateLong: formatDateLong(now, locale),
  };
}

async function getConfigData(projectId: string): Promise<Record<string, string>> {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      configuration: {
        select: {
          name: true,
          logo: true,
          email: true,
          telNo: true,
          website: true,
          street: true,
          addon: true,
          zip: true,
          place: true,
          country: true,
          iban: true,
          bic: true,
          altfgDefaultEvidence: true,
          altfgDefaultDeclarationForm: true,
        },
      },
    },
  });

  const config = project?.configuration;
  if (!config) return {};

  return {
    name: config.name ?? '',
    logo: config.logo ?? '',
    email: config.email ?? '',
    telNo: config.telNo ?? '',
    website: config.website ?? '',
    street: config.street ?? '',
    addon: config.addon ?? '',
    zip: config.zip ?? '',
    place: config.place ?? '',
    country: config.country ?? '',
    fullAddress: [config.street, config.addon, `${config.zip ?? ''} ${config.place ?? ''}`.trim()]
      .filter(Boolean)
      .join(', '),
    iban: config.iban ?? '',
    bic: config.bic ?? '',
    altfgDefaultEvidence: config.altfgDefaultEvidence ?? '',
    altfgDefaultDeclarationForm: config.altfgDefaultDeclarationForm ?? '',
  };
}

type TemplateLenderRow = Prisma.LenderGetPayload<{ include: typeof lenderTemplateInclude }>;

function calculateTemplateLender(lender: TemplateLenderRow, options?: CalculationOptions) {
  return calculateLenderFields(
    parseAdditionalFields({
      ...lender,
      loans: lender.loans.map((loan) => parseAdditionalFields(loan)),
    }),
    options,
  );
}

/** Adds `hasAccount` with one query for all lenders, so the password hash is never loaded into merge data. */
async function withAccountFlags<T extends { user?: { id: string } | null }>(
  lenders: T[],
): Promise<(T & { hasAccount: boolean })[]> {
  const userIds = lenders.flatMap((lender) => (lender.user ? [lender.user.id] : []));
  const withPassword =
    userIds.length > 0
      ? await db.user.findMany({ where: { id: { in: userIds }, password: { not: null } }, select: { id: true } })
      : [];
  const hasPassword = new Set(withPassword.map((user) => user.id));
  return lenders.map((lender) => ({ ...lender, hasAccount: lender.user ? hasPassword.has(lender.user.id) : false }));
}

async function withAccountFlag<T extends { user?: { id: string } | null }>(
  lender: T,
): Promise<T & { hasAccount: boolean }> {
  const [flagged] = await withAccountFlags([lender]);
  return flagged;
}

async function getCalculatedLender(lenderId: string) {
  const lender = await db.lender.findUnique({
    where: { id: lenderId },
    include: lenderTemplateInclude,
  });

  if (!lender) return null;

  return calculateTemplateLender(await withAccountFlag(lender));
}

async function getCalculatedLoan(loanId: string) {
  const loan = await db.loan.findUnique({
    where: { id: loanId },
    include: loanTemplateInclude,
  });

  if (!loan) return null;

  const lender = await withAccountFlag(loan.lender);
  const calculatedLender = calculateLenderFields(
    parseAdditionalFields({
      ...lender,
      loans: lender.loans.map((relatedLoan) => parseAdditionalFields(relatedLoan)),
    }),
  );

  return calculateLoanFields(parseAdditionalFields({ ...loan, lender: calculatedLender }));
}

type TemplateNoteRecord = Record<string, unknown> & {
  createdAt: Date | string | null;
  createdBy?: { name: string | null } | null;
};

type TemplateTransactionRecord = Record<string, unknown> & {
  amount: number;
  date: Date | string | null;
};

/** Top-level `latestTransaction` / `transaction` merge fields (flat object, same keys as `TRANSACTION_FIELDS`). */
function formatTransactionMergeFields(transaction: TemplateTransactionRecord, locale: string) {
  const rawType = transaction.type as string | undefined;
  const rawPayment = transaction.paymentType as string | undefined;
  return {
    type: transactionTypeLabel(rawType, locale),
    amount: formatCurrency(transaction.amount, locale),
    date: formatDateShort(transaction.date, locale),
    dateLong: formatDateLong(transaction.date, locale),
    paymentType: rawPayment ? paymentTypeLabel(rawPayment, locale) : '',
  };
}

type TemplateLoanRecord = Record<string, unknown> & {
  amount: number;
  interestRate: number;
  signDate: Date | string | null;
  endDate: Date | string | null;
  terminationDate: Date | string | null;
  isSavingsContract?: boolean;
  savingsRateType?: string | null;
  savingsMonthlyAmount?: number | null;
  savingsDepositCount?: number | null;
  savingsFirstDepositDate?: Date | string | null;
  savingsLastDepositDate?: Date | string | null;
  balance: number;
  interest: number;
  deposits: number;
  depositsCount?: number;
  requiredDepositsCount?: number;
  withdrawals: number;
  interestPaid: number;
  interestError: number;
  notReclaimed: number;
  repaidDate?: Date | string | null;
  repayDate?: Date | string | null;
  isTerminated?: boolean;
  transactions?: TemplateTransactionRecord[];
  notes?: TemplateNoteRecord[];
};

type TemplateLenderRecord = Record<string, unknown> & {
  type?: 'PERSON' | 'ORGANISATION';
  salutation?: string;
  firstName?: string | null;
  lastName?: string | null;
  organisationName?: string | null;
  titlePrefix?: string | null;
  titleSuffix?: string | null;
  street?: string | null;
  addon?: string | null;
  zip?: string | null;
  place?: string | null;
  balance?: number;
  interest?: number;
  deposits?: number;
  withdrawals?: number;
  interestPaid?: number;
  interestError?: number;
  notReclaimed?: number;
  amount?: number;
  interestRate?: number;
  balanceInterestRate?: number;
  totalLoans?: number;
  activeLoans?: number;
  /** Whether the Kreditgeber*in has an Account; set by `withAccountFlag`, never from the password itself. */
  hasAccount?: boolean;
  loans?: TemplateLoanRecord[];
  notes?: TemplateNoteRecord[];
};

function formatNote(note: TemplateNoteRecord, locale: string) {
  const createdByName = note.createdBy?.name ?? '';

  return {
    note: {
      ...note,
      createdAt: formatDateShort(note.createdAt, locale),
      createdAtLong: formatDateLong(note.createdAt, locale),
      createdByName,
      createdBy: {
        name: createdByName,
      },
    },
  };
}

function formatTransaction(transaction: TemplateTransactionRecord, locale: string) {
  const rawType = transaction.type as string | undefined;
  const rawPayment = transaction.paymentType as string | undefined;
  return {
    transaction: {
      ...transaction,
      type: transactionTypeLabel(rawType, locale),
      amount: formatCurrency(transaction.amount, locale),
      date: formatDateShort(transaction.date, locale),
      dateLong: formatDateLong(transaction.date, locale),
      paymentType: rawPayment ? paymentTypeLabel(rawPayment, locale) : '',
    },
  };
}

/** Synthetic first/last rows for `transactionsYearly` (LENDER_YEARLY): opening / closing balance for the year. */
function formatYearlyBalanceBoundaryRow(
  position: 'opening' | 'closing',
  balance: number,
  year: number,
  locale: string,
) {
  const date = position === 'opening' ? new Date(year, 0, 1) : new Date(year, 11, 31);
  const typeKey = position === 'opening' ? 'YEAR_OPENING_BALANCE' : 'YEAR_CLOSING_BALANCE';
  return {
    transaction: {
      type: transactionTypeLabel(typeKey, locale),
      amount: formatCurrency(balance, locale),
      date: formatDateShort(date, locale),
      dateLong: formatDateLong(date, locale),
      paymentType: '',
    },
  };
}

function buildTransactionsYearlyList(
  loan: TemplateLoanRecord,
  year: number,
  yearRow: YearlyRow | undefined,
  locale: string,
) {
  const begin = yearRow ? yearRow.begin.toNumber() : 0;
  const end = yearRow ? yearRow.end.toNumber() : 0;

  const opening = formatYearlyBalanceBoundaryRow('opening', begin, year, locale);
  const closing = formatYearlyBalanceBoundaryRow('closing', end, year, locale);

  const inYear = sortTransactions(
    (loan.transactions ?? []).filter((t) => new Date(t.date as Date | string).getFullYear() === year) as Transaction[],
  );

  const middle = inYear.map((t) => formatTransaction(t as TemplateTransactionRecord, locale));

  return [opening, ...middle, closing];
}

function rawYearlyBoundaryRow(position: 'opening' | 'closing', balance: number, year: number) {
  const date = position === 'opening' ? new Date(year, 0, 1) : new Date(year, 11, 31);
  const typeKey = position === 'opening' ? 'YEAR_OPENING_BALANCE' : 'YEAR_CLOSING_BALANCE';
  return rawTransactionScope({
    type: typeKey,
    amount: balance,
    date,
    paymentType: '',
  });
}

function buildRawTransactionsYearlyList(loan: TemplateLoanRecord, year: number, yearRow: YearlyRow | undefined) {
  const begin = yearRow ? yearRow.begin.toNumber() : 0;
  const end = yearRow ? yearRow.end.toNumber() : 0;
  const opening = rawYearlyBoundaryRow('opening', begin, year);
  const closing = rawYearlyBoundaryRow('closing', end, year);
  const inYear = sortTransactions(
    (loan.transactions ?? []).filter(
      (transaction) => new Date(transaction.date as Date | string).getFullYear() === year,
    ) as Transaction[],
  );
  const middle = inYear.map((transaction) => rawTransactionScope(transaction));
  return [opening, ...middle, closing];
}

function loanRawDates(loan: TemplateLoanRecord): RawLoanDates {
  const resolvedFirstDepositDate = loan.isSavingsContract
    ? resolveSavingsFirstDepositDate(loan.savingsFirstDepositDate, loan.signDate)
    : null;
  const resolvedLastDepositDate = loan.isSavingsContract
    ? resolveSavingsLastDepositDate(
        loan.savingsFirstDepositDate,
        loan.savingsLastDepositDate,
        loan.savingsDepositCount,
        loan.signDate,
      )
    : null;
  return {
    signDate: loan.signDate,
    endDate: loan.endDate,
    terminationDate: loan.terminationDate,
    savingsFirstDepositDate: resolvedFirstDepositDate,
    savingsLastDepositDate: resolvedLastDepositDate,
    repaidDate: loan.repaidDate,
    repayDate: loan.repayDate,
  };
}

function additionalConfigsFrom(source: unknown): {
  lender: ReturnType<typeof readAdditionalFieldConfigs>;
  loan: ReturnType<typeof readAdditionalFieldConfigs>;
} {
  const project = source && typeof source === 'object' && 'project' in source ? source.project : undefined;
  const configuration =
    project && typeof project === 'object' && project && 'configuration' in project ? project.configuration : undefined;
  const config =
    configuration && typeof configuration === 'object' && configuration
      ? (configuration as { lenderAdditionalFields?: unknown; loanAdditionalFields?: unknown })
      : {};
  return {
    lender: readAdditionalFieldConfigs(config.lenderAdditionalFields),
    loan: readAdditionalFieldConfigs(config.loanAdditionalFields),
  };
}

function rawLoanLoopItem(
  loan: TemplateLoanRecord,
  loanConfigs: ReturnType<typeof readAdditionalFieldConfigs>,
  projectInterestMethod?: InterestMethod | null,
) {
  return {
    loan: rawLoanWithProjectFields(loan, loanConfigs, projectInterestMethod),
    transactions: (loan.transactions ?? []).map((transaction) => rawTransactionScope(transaction)),
    notes: (loan.notes ?? []).map((note) => rawNoteScope(note)),
  };
}

function buildLenderRaw(
  lender: TemplateLenderRecord,
  configs: {
    lender: ReturnType<typeof readAdditionalFieldConfigs>;
    loan: ReturnType<typeof readAdditionalFieldConfigs>;
  },
) {
  return {
    lender: rawLenderFields(lender, configs.lender),
    loans: (lender.loans ?? []).map((loan) =>
      rawLoanLoopItem(loan, configs.loan, projectSettingsOf(lender).interestMethod),
    ),
    notes: (lender.notes ?? []).map((note) => rawNoteScope(note)),
  };
}

function withMergeScopes(
  now: Date,
  locale: string,
  config: Record<string, string>,
  display: Record<string, unknown>,
  raw: Record<string, unknown>,
  links: Omit<SystemLinkContext, 'locale'> = {},
) {
  return withTemplateRaw(
    withSystemMergeData(
      {
        platform: getPlatformData(),
        config,
        misc: getMiscMergeTagValues(now, locale),
        ...display,
      },
      { locale, ...links },
    ),
    {
      platform: getPlatformData(),
      config,
      misc: { dateShort: now },
      ...raw,
    },
  );
}

function savingsRateTypeLabel(rateType: string | null | undefined) {
  if (rateType === 'FIXED') return 'Feste Rate';
  if (rateType === 'VARYING') return 'Variable Raten';
  return '';
}

function formatSavingsSummary(loan: TemplateLoanRecord, locale: string) {
  if (!loan.isSavingsContract || loan.savingsDepositCount == null) return '';

  const t = createTranslator({
    locale: 'de',
    messages: deDashboardMessages,
    namespace: 'loans.table',
  });

  if (loan.savingsRateType === 'FIXED' && loan.savingsMonthlyAmount != null) {
    return t('savingsContractFixedSummary', {
      months: loan.savingsDepositCount,
      amount: formatCurrency(loan.savingsMonthlyAmount, locale),
    });
  }

  return t('savingsContractSummary', { months: loan.savingsDepositCount });
}

function formatSavingsPaymentStatus(loan: TemplateLoanRecord) {
  if (!loan.isSavingsContract) return '';

  const required = loan.requiredDepositsCount ?? loan.savingsDepositCount;
  if (required == null) return '';

  return `${loan.depositsCount ?? 0} von ${required} Raten eingezahlt`;
}

type ProjectSettings = {
  country?: string | null;
  interestMethod?: InterestMethod | null;
  altfgDefaultDeclarationForm?: InvestorDeclarationForm | null;
};

/** How the Kredit's Anlegererklärung is given: its own "Abgegeben als", else the project's default. */
function declarationFormOf(loan: TemplateLoanRecord): InvestorDeclarationForm | '' {
  return (
    (loan.investorDeclarationForm as InvestorDeclarationForm | null | undefined) ??
    projectSettingsOf(loan.lender).altfgDefaultDeclarationForm ??
    ''
  );
}

/** The raw loan scope for Bedingungen, plus the fields that depend on the project's settings. */
function rawLoanWithProjectFields(
  loan: TemplateLoanRecord,
  loanConfigs: ReturnType<typeof readAdditionalFieldConfigs>,
  projectInterestMethod?: InterestMethod | null,
) {
  return {
    ...rawLoanFields(loan, loanRawDates(loan), loanConfigs),
    investorDeclarationForm: declarationFormOf(loan),
    compoundInterest: usesCompoundInterest(
      loan.altInterestMethod as InterestMethod | null | undefined,
      projectInterestMethod ?? projectSettingsOf(loan.lender).interestMethod,
    ),
  };
}

/** The project settings a lender or loan record carries through `lender.project.configuration`, if loaded. */
function projectSettingsOf(record: unknown): ProjectSettings {
  const project = (record as { project?: { configuration?: ProjectSettings } } | null | undefined)?.project;
  return project?.configuration ?? {};
}

function formatLoanFields(loan: TemplateLoanRecord, locale: string, projectInterestMethod?: InterestMethod | null) {
  const compoundInterest = usesCompoundInterest(
    loan.altInterestMethod as InterestMethod | null | undefined,
    projectInterestMethod ?? projectSettingsOf(loan.lender).interestMethod,
  );
  const resolvedFirstDepositDate = loan.isSavingsContract
    ? resolveSavingsFirstDepositDate(loan.savingsFirstDepositDate, loan.signDate)
    : null;
  const resolvedLastDepositDate = loan.isSavingsContract
    ? resolveSavingsLastDepositDate(
        loan.savingsFirstDepositDate,
        loan.savingsLastDepositDate,
        loan.savingsDepositCount,
        loan.signDate,
      )
    : null;

  return {
    ...loan,
    amount: formatCurrency(loan.amount, locale),
    interestRate: formatPercentage(loan.interestRate, locale),
    signDate: formatDateShort(loan.signDate, locale),
    signDateLong: formatDateLong(loan.signDate, locale),
    endDate: formatDateShort(loan.endDate, locale),
    endDateLong: formatDateLong(loan.endDate, locale),
    terminationDate: formatDateShort(loan.terminationDate, locale),
    terminationDateLong: formatDateLong(loan.terminationDate, locale),
    interestPaymentType: interestPaymentTypeLabel(loan.interestPaymentType as string | null | undefined),
    contractStatus: loan.contractStatus === 'COMPLETED' ? 'Abgeschlossen' : 'Laufend',
    isSavingsContract: loan.isSavingsContract ? 'Ja' : 'Nein',
    savingsRateType: loan.isSavingsContract ? savingsRateTypeLabel(loan.savingsRateType) : '',
    savingsMonthlyAmount:
      loan.isSavingsContract && loan.savingsRateType === 'FIXED'
        ? formatCurrency(loan.savingsMonthlyAmount, locale)
        : '',
    savingsDepositCount:
      loan.isSavingsContract && loan.savingsDepositCount != null ? String(loan.savingsDepositCount) : '',
    savingsFirstDepositDate: loan.isSavingsContract ? formatDateShort(resolvedFirstDepositDate, locale) : '',
    savingsFirstDepositDateLong: loan.isSavingsContract ? formatDateLong(resolvedFirstDepositDate, locale) : '',
    savingsLastDepositDate: loan.isSavingsContract ? formatDateShort(resolvedLastDepositDate, locale) : '',
    savingsLastDepositDateLong: loan.isSavingsContract ? formatDateLong(resolvedLastDepositDate, locale) : '',
    savingsSummary: formatSavingsSummary(loan, locale),
    balance: formatCurrency(loan.balance, locale),
    interest: formatCurrency(loan.interest, locale),
    deposits: formatCurrency(loan.deposits, locale),
    depositsCount: String(loan.depositsCount ?? 0),
    savingsPaymentStatus: formatSavingsPaymentStatus(loan),
    withdrawals: formatCurrency(loan.withdrawals, locale),
    interestPaid: formatCurrency(loan.interestPaid, locale),
    interestError: formatCurrency(loan.interestError, locale),
    notReclaimed: formatCurrency(loan.notReclaimed, locale),
    repaidDate: loan.repaidDate ? formatDateShort(loan.repaidDate, locale) : '',
    repaidDateLong: loan.repaidDate ? formatDateLong(loan.repaidDate, locale) : '',
    repayDate: loan.repayDate ? formatDateShort(loan.repayDate, locale) : '',
    repayDateLong: loan.repayDate ? formatDateLong(loan.repayDate, locale) : '',
    totalRuntime: formatLoanTotalRuntimeMergeValue(loan),
    isTerminated: loan.isTerminated ? 'Ja' : 'Nein',
    terminationPeriodText: periodText(
      loan.terminationPeriod as number | null | undefined,
      loan.terminationPeriodType as DurationType | null | undefined,
    ),
    durationText: periodText(
      loan.duration as number | null | undefined,
      loan.durationType as DurationType | null | undefined,
    ),
    compoundInterest: compoundInterest ? 'Ja' : 'Nein',
    investorDeclarationForm: investorDeclarationFormLabel(declarationFormOf(loan)),
    ...loanOfferingMergeFields(loan, locale),
  };
}

function formatLenderFields(lender: TemplateLenderRecord, locale: string) {
  const homeCountry = projectSettingsOf(lender).country;
  return {
    ...lender,
    fullName: getLenderName(lender),
    type: lender.type === 'PERSON' ? 'Person' : 'Organisation',
    salutation: lender.salutation === 'FORMAL' ? 'Formell' : 'Persönlich',
    salutationText:
      lender.salutation === 'FORMAL'
        ? `Sehr geehrte(r) ${lender.firstName ?? ''} ${lender.lastName ?? ''}`.trim()
        : `Liebe(r) ${lender.firstName ?? ''}`.trim(),
    fullAddress: [lender.street, lender.addon, `${lender.zip ?? ''} ${lender.place ?? ''}`.trim()]
      .filter(Boolean)
      .join(', '),
    addressLines: addressLines(lender as Parameters<typeof addressLines>[0], homeCountry),
    postalCodeWithCountry: postalCodeWithCountry(
      lender.zip as string | null | undefined,
      lender.country as string | null | undefined,
      homeCountry,
    ),
    balance: formatCurrency(lender.balance ?? 0, locale),
    interest: formatCurrency(lender.interest ?? 0, locale),
    deposits: formatCurrency(lender.deposits ?? 0, locale),
    withdrawals: formatCurrency(lender.withdrawals ?? 0, locale),
    interestPaid: formatCurrency(lender.interestPaid ?? 0, locale),
    interestError: formatCurrency(lender.interestError ?? 0, locale),
    notReclaimed: formatCurrency(lender.notReclaimed ?? 0, locale),
    amount: formatCurrency(lender.amount ?? 0, locale),
    interestRate: formatPercentage(lender.interestRate ?? 0, locale),
    balanceInterestRate: formatPercentage(lender.balanceInterestRate ?? 0, locale),
    totalLoans: String(lender.totalLoans ?? 0),
    activeLoans: String(lender.activeLoans ?? 0),
    hasAccount: lender.hasAccount ? 'Ja' : 'Nein',
  };
}

function buildLenderTemplateData(lender: TemplateLenderRecord, locale: string) {
  return {
    lender: formatLenderFields(lender, locale),
    loans: (lender.loans ?? []).map((loan: TemplateLoanRecord) => ({
      loan: formatLoanFields(loan, locale, projectSettingsOf(lender).interestMethod),
      transactions: Array.isArray(loan.transactions)
        ? loan.transactions.map((transaction: TemplateTransactionRecord) => formatTransaction(transaction, locale))
        : [],
      notes: Array.isArray(loan.notes) ? loan.notes.map((note: TemplateNoteRecord) => formatNote(note, locale)) : [],
    })),
    notes: (lender.notes ?? []).map((note: TemplateNoteRecord) => formatNote(note, locale)),
  };
}

/** Synthetic interest rows from `calculateLoanFields` must not be passed to `calculateLoanPerYear`. */
function stripSyntheticInterestTransactions(loan: TemplateLoanRecord): TemplateLoanRecord {
  return {
    ...loan,
    transactions: (loan.transactions ?? []).filter((t) => (t as { type?: string }).type !== TransactionType.INTEREST),
  };
}

function loanForPerYearCalc(loan: TemplateLoanRecord, lender: TemplateLenderRecord): LoanWithRelations {
  const stripped = stripSyntheticInterestTransactions(loan);
  const withLender = {
    ...stripped,
    lender: parseAdditionalFields(lender as unknown as LenderWithRelations),
  };
  return parseAdditionalFields(withLender as { additionalFields?: unknown }) as unknown as LoanWithRelations;
}

type YearlyRow = {
  year: number;
  begin: Prisma.Decimal;
  end: Prisma.Decimal;
  withdrawals: Prisma.Decimal;
  deposits: Prisma.Decimal;
  notReclaimed: Prisma.Decimal;
  interestPaid: Prisma.Decimal;
  interest: Prisma.Decimal;
  /** Zinsübertrag booked this year by an Import: part of the Kontostand, not of the year's Zinsen (ADR 0010). */
  interestCarryover: Prisma.Decimal;
  interestError: Prisma.Decimal;
};

function formatYearlyScopeFields(
  year: number,
  row: YearlyRow | null | undefined,
  locale: string,
): Record<string, string> {
  const z = (d: Prisma.Decimal | number) => formatCurrency(typeof d === 'number' ? d : d.toNumber(), locale);
  if (!row) {
    return {
      year: String(year),
      begin: z(0),
      end: z(0),
      deposits: z(0),
      withdrawals: z(0),
      interest: z(0),
      interestCarryover: z(0),
      interestPaid: z(0),
      notReclaimed: z(0),
      interestError: z(0),
    };
  }
  return {
    year: String(year),
    begin: z(row.begin),
    end: z(row.end),
    deposits: z(row.deposits),
    withdrawals: z(row.withdrawals),
    interest: z(row.interest),
    interestCarryover: z(row.interestCarryover),
    interestPaid: z(row.interestPaid),
    notReclaimed: z(row.notReclaimed),
    interestError: z(row.interestError),
  };
}

function buildLenderYearlyTemplateData(lender: TemplateLenderRecord, year: number, locale: string) {
  const toDate = new Date(year + 1, 1, 1);

  const agg = {
    begin: 0,
    end: 0,
    deposits: 0,
    withdrawals: 0,
    interest: 0,
    interestCarryover: 0,
    interestPaid: 0,
    notReclaimed: 0,
    interestError: 0,
  };

  const configs = additionalConfigsFrom(lender);
  /** All loans appear in `{{#loans}}` / PDF loops; `loanYearly` is per-year (zeros if no row). */
  const loans = (lender.loans ?? []).map((loan: TemplateLoanRecord) => {
    let yearRow: YearlyRow | undefined;
    try {
      const perYear = calculateLoanPerYear(loanForPerYearCalc(loan, lender), toDate);
      yearRow = perYear.find((e) => e.year === year) as YearlyRow | undefined;
      if (yearRow) {
        agg.begin += yearRow.begin.toNumber();
        agg.end += yearRow.end.toNumber();
        agg.deposits += yearRow.deposits.toNumber();
        agg.withdrawals += yearRow.withdrawals.toNumber();
        agg.interest += yearRow.interest.toNumber();
        agg.interestCarryover += yearRow.interestCarryover.toNumber();
        agg.interestPaid += yearRow.interestPaid.toNumber();
        agg.notReclaimed += yearRow.notReclaimed.toNumber();
        agg.interestError += yearRow.interestError.toNumber();
      }
    } catch {
      // keep zeros for this loan
    }

    const yearlyNumbers = {
      begin: yearRow ? yearRow.begin.toNumber() : 0,
      end: yearRow ? yearRow.end.toNumber() : 0,
      deposits: yearRow ? yearRow.deposits.toNumber() : 0,
      withdrawals: yearRow ? yearRow.withdrawals.toNumber() : 0,
      interest: yearRow ? yearRow.interest.toNumber() : 0,
      interestCarryover: yearRow ? yearRow.interestCarryover.toNumber() : 0,
      interestPaid: yearRow ? yearRow.interestPaid.toNumber() : 0,
      notReclaimed: yearRow ? yearRow.notReclaimed.toNumber() : 0,
      interestError: yearRow ? yearRow.interestError.toNumber() : 0,
    };

    return {
      display: {
        loan: formatLoanFields(loan, locale, projectSettingsOf(lender).interestMethod),
        loanYearly: formatYearlyScopeFields(year, yearRow, locale),
        transactions: Array.isArray(loan.transactions)
          ? loan.transactions.map((transaction: TemplateTransactionRecord) => formatTransaction(transaction, locale))
          : [],
        transactionsYearly: buildTransactionsYearlyList(loan, year, yearRow, locale),
        notes: Array.isArray(loan.notes) ? loan.notes.map((note: TemplateNoteRecord) => formatNote(note, locale)) : [],
      },
      raw: {
        ...rawLoanLoopItem(loan, configs.loan, projectSettingsOf(lender).interestMethod),
        loanYearly: rawYearlyFields(year, yearlyNumbers),
        transactionsYearly: buildRawTransactionsYearlyList(loan, year, yearRow),
      },
    };
  });

  const lenderYearly = {
    ...formatYearlyScopeFields(
      year,
      {
        year,
        begin: new Prisma.Decimal(agg.begin),
        end: new Prisma.Decimal(agg.end),
        withdrawals: new Prisma.Decimal(agg.withdrawals),
        deposits: new Prisma.Decimal(agg.deposits),
        notReclaimed: new Prisma.Decimal(agg.notReclaimed),
        interestPaid: new Prisma.Decimal(agg.interestPaid),
        interest: new Prisma.Decimal(agg.interest),
        interestCarryover: new Prisma.Decimal(agg.interestCarryover),
        interestError: new Prisma.Decimal(agg.interestError),
      },
      locale,
    ),
  };

  const lenderYearlyRaw = rawYearlyFields(year, {
    begin: agg.begin,
    end: agg.end,
    deposits: agg.deposits,
    withdrawals: agg.withdrawals,
    interest: agg.interest,
    interestCarryover: agg.interestCarryover,
    interestPaid: agg.interestPaid,
    notReclaimed: agg.notReclaimed,
    interestError: agg.interestError,
  });

  return {
    display: {
      lender: formatLenderFields(lender, locale),
      lenderYearly,
      loans: loans.map((item) => item.display),
      notes: (lender.notes ?? []).map((note: TemplateNoteRecord) => formatNote(note, locale)),
    },
    raw: {
      lender: rawLenderFields(lender, configs.lender),
      lenderYearly: lenderYearlyRaw,
      loans: loans.map((item) => item.raw),
      notes: (lender.notes ?? []).map((note) => rawNoteScope(note)),
    },
  };
}

async function getProjectTemplateData(projectId: string, locale: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      slug: true,
      configuration: {
        select: {
          name: true,
          lenderAdditionalFields: true,
          loanAdditionalFields: true,
        },
      },
      lenders: {
        include: lenderTemplateInclude,
      },
    },
  });

  if (!project) return null;

  const now = new Date();
  const config = await getConfigData(project.id);
  const projectConfigs = {
    lender: readAdditionalFieldConfigs(project.configuration?.lenderAdditionalFields),
    loan: readAdditionalFieldConfigs(project.configuration?.loanAdditionalFields),
  };
  const lenders = (await withAccountFlags(project.lenders)).map((lender) =>
    calculateLenderFields(
      parseAdditionalFields({
        ...lender,
        loans: lender.loans.map((loan) => parseAdditionalFields(loan)),
      }),
    ),
  );
  const lenderScopes = lenders.map((lender) => {
    const fromLender = additionalConfigsFrom(lender);
    const configs = fromLender.lender.length > 0 || fromLender.loan.length > 0 ? fromLender : projectConfigs;
    return {
      display: buildLenderTemplateData(lender, locale),
      raw: buildLenderRaw(lender, configs),
    };
  });

  return withMergeScopes(
    now,
    locale,
    config,
    {
      project: {
        name: project.configuration?.name ?? '',
        slug: project.slug,
      },
      lenders: lenderScopes.map((scope) => scope.display),
    },
    {
      project: {
        name: project.configuration?.name ?? '',
        slug: project.slug,
      },
      lenders: lenderScopes.map((scope) => scope.raw),
    },
  );
}

export async function getTemplateData(
  dataset: TemplateDataset,
  recordId?: string | null,
  locale = 'de',
  projectId?: string,
  options?: TemplateDataOptions,
): Promise<Record<string, unknown> | null> {
  if (dataset === 'LENDER') {
    if (!recordId) return null;

    const lender = await getCalculatedLender(recordId);
    if (!lender) return null;

    const now = new Date();
    const resolvedProjectId = projectId || lender.project?.id;
    const config = resolvedProjectId ? await getConfigData(resolvedProjectId) : {};

    return withMergeScopes(
      now,
      locale,
      config,
      buildLenderTemplateData(lender, locale),
      buildLenderRaw(lender, additionalConfigsFrom(lender)),
      { projectId: resolvedProjectId, lenderEmail: lender.email },
    );
  }

  if (dataset === 'LOAN') {
    if (!recordId) return null;

    const loan = await getCalculatedLoan(recordId);
    if (!loan) return null;

    const now = new Date();
    const resolvedProjectId = projectId || loan.lender.project?.id;
    const config = resolvedProjectId ? await getConfigData(resolvedProjectId) : {};
    const sortedTransactions = [...(loan.transactions ?? [])].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
    const latest = sortedTransactions[0] as TemplateTransactionRecord | undefined;
    const configs = additionalConfigsFrom(loan.lender);

    return withMergeScopes(
      now,
      locale,
      config,
      {
        lender: formatLenderFields(loan.lender, locale),
        loan: formatLoanFields(loan, locale),
        latestTransaction: latest
          ? formatTransactionMergeFields(latest, locale)
          : { type: '', amount: '', date: '', dateLong: '', paymentType: '' },
        transactions: (loan.transactions ?? []).map((transaction) => formatTransaction(transaction, locale)),
        notes: (loan.notes ?? []).map((note) => formatNote(note, locale)),
      },
      {
        lender: rawLenderFields(loan.lender, configs.lender),
        loan: rawLoanWithProjectFields(loan, configs.loan),
        latestTransaction: latest
          ? rawTransactionFields(latest)
          : { type: '', amount: null, date: null, paymentType: '' },
        transactions: (loan.transactions ?? []).map((transaction) => rawTransactionScope(transaction)),
        notes: (loan.notes ?? []).map((note) => rawNoteScope(note)),
      },
      { loanId: loan.id, projectId: resolvedProjectId, lenderEmail: loan.lender.email },
    );
  }

  if (dataset === 'TRANSACTION') {
    if (!recordId) return null;

    const txMeta = await db.transaction.findUnique({
      where: { id: recordId },
      select: { id: true, loanId: true },
    });
    if (!txMeta) return null;

    const loan = await getCalculatedLoan(txMeta.loanId);
    if (!loan) return null;

    const specificTx = (loan.transactions ?? []).find((t) => (t as { id?: string }).id === recordId);
    if (!specificTx) return null;

    const now = new Date();
    const resolvedProjectId = projectId || loan.lender.project?.id;
    const config = resolvedProjectId ? await getConfigData(resolvedProjectId) : {};
    const configs = additionalConfigsFrom(loan.lender);
    const transaction = specificTx as TemplateTransactionRecord;

    return withMergeScopes(
      now,
      locale,
      config,
      {
        lender: formatLenderFields(loan.lender, locale),
        loan: formatLoanFields(loan, locale),
        transaction: formatTransactionMergeFields(transaction, locale),
        transactions: (loan.transactions ?? []).map((item) => formatTransaction(item, locale)),
        notes: (loan.notes ?? []).map((note) => formatNote(note, locale)),
      },
      {
        lender: rawLenderFields(loan.lender, configs.lender),
        loan: rawLoanWithProjectFields(loan, configs.loan),
        transaction: rawTransactionFields(transaction),
        transactions: (loan.transactions ?? []).map((item) => rawTransactionScope(item)),
        notes: (loan.notes ?? []).map((note) => rawNoteScope(note)),
      },
      { loanId: loan.id, projectId: resolvedProjectId, lenderEmail: loan.lender.email },
    );
  }

  if (dataset === 'USER') {
    const user = recordId
      ? await db.user.findUnique({
          where: { id: recordId },
          select: { name: true, email: true },
        })
      : { name: 'Anna Beispiel', email: 'anna@example.com' };
    if (!user) return null;

    const now = new Date();
    const digest = sampleForumDigestMergeData(locale);
    const userFields = { name: user.name ?? '', email: user.email ?? '' };
    return withMergeScopes(now, locale, {}, { user: userFields, ...digest }, { user: userFields, ...digest });
  }

  if (dataset === 'PROJECT' || dataset === 'PROJECT_YEARLY') {
    const resolvedProjectId = recordId ?? projectId;
    if (!resolvedProjectId) return null;

    return getProjectTemplateData(resolvedProjectId, locale);
  }

  if (dataset === 'LENDER_YEARLY') {
    if (!recordId) return null;

    const lender = await getCalculatedLender(recordId);
    if (!lender) return null;

    const now = new Date();
    const resolvedProjectId = projectId || lender.project?.id;
    const config = resolvedProjectId ? await getConfigData(resolvedProjectId) : {};

    const lastCompleteYear = new Date().getFullYear() - 1;
    const requestedYear = options?.year ?? lastCompleteYear;
    if (requestedYear > lastCompleteYear) return null;
    const yearly = buildLenderYearlyTemplateData(lender, requestedYear, locale);
    return withMergeScopes(now, locale, config, yearly.display, yearly.raw);
  }

  return null;
}

/**
 * `LENDER_YEARLY` merge data of several Kreditgeber*innen of one project, loaded in one query, for the
 * Kontomitteilungen Export. Unlike `getTemplateData`, the current year is allowed: its figures are computed
 * as of 31 Dec, so the Zinsertrag covers the whole year.
 */
export async function getLendersYearlyTemplateData(
  projectId: string,
  lenderIds: string[],
  year: number,
  locale = 'de',
): Promise<Map<string, Record<string, unknown>>> {
  const lenders = await db.lender.findMany({
    where: { projectId, id: { in: lenderIds } },
    include: lenderTemplateInclude,
  });
  const now = new Date();
  const config = await getConfigData(projectId);
  const calculationOptions = year >= now.getFullYear() ? { toDate: payoutAsOfDate(year) } : undefined;

  return new Map(
    (await withAccountFlags(lenders)).map((lender) => {
      const yearly = buildLenderYearlyTemplateData(calculateTemplateLender(lender, calculationOptions), year, locale);
      return [lender.id, withMergeScopes(now, locale, config, yearly.display, yearly.raw)];
    }),
  );
}

function lookupMergePath(scope: Record<string, unknown>, path: string): unknown {
  let current: unknown = scope;
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export type ContractFormInput = {
  projectId: string;
  /** The Emission the contract is for; its name, number, Verwendungszweck and current Infopaket-Version are printed. */
  offeringId: string;
  /** With a Kreditgeber*in, their data is printed; without, it is left to fill in (Blankovertrag). */
  lenderId?: string | null;
  /** The terms of a Kreditvorlage: fixed values are printed, ranges stay fillable with a hint. */
  loanTemplateId?: string | null;
  locale?: string;
};

/**
 * Merge data for a LOAN document printed as a form (Vertragsformular, Blankovertrag) before the Kredit
 * exists. Values that are not known yet print as blank lines in text and as fillable fields in Formularfelder.
 * Returns null when the Emission, Kreditgeber*in or Kreditvorlage is not in the project. The caller checks
 * that the user manages the project.
 */
export async function getContractFormTemplateDataUnsafe({
  projectId,
  offeringId,
  lenderId,
  loanTemplateId,
  locale = 'de',
}: ContractFormInput): Promise<Record<string, unknown> | null> {
  const [project, offering, loanTemplate, lender] = await Promise.all([
    db.project.findUnique({
      where: { id: projectId },
      select: {
        configuration: {
          select: { interestMethod: true, altInterestMethods: true, altfgDefaultDeclarationForm: true },
        },
      },
    }),
    db.offering.findFirst({ where: { id: offeringId, projectId }, select: loanOfferingTemplateInclude.select }),
    loanTemplateId
      ? db.loanTemplate.findFirst({ where: { id: loanTemplateId, configuration: { project: { id: projectId } } } })
      : null,
    lenderId ? getCalculatedLender(lenderId) : null,
  ]);
  if (!project || !offering) return null;
  if (loanTemplateId && !loanTemplate) return null;
  if (lenderId && (!lender || lender.projectId !== projectId)) return null;

  const config = await getConfigData(projectId);
  const terms = loanTemplateFormValues(
    loanTemplate,
    {
      interestMethod: project.configuration?.interestMethod ?? null,
      altInterestMethods: project.configuration?.altInterestMethods ?? [],
    },
    locale,
  );
  // The Infopaket-Version valid today is the one handed out with the form.
  const offeringRecord = { offering, signDate: new Date() };
  const configs = lender ? additionalConfigsFrom(lender) : null;
  const offeringFields = loanOfferingMergeFields(offeringRecord, locale);
  // No Infopaket-Version valid yet: leave a line to write the version on.
  if (!offeringFields.informationPackage.versionNumber) {
    offeringFields.informationPackage = { versionNumber: BLANK_LINE, validFrom: BLANK_LINE, validFromLong: BLANK_LINE };
  }

  // The Anlegererklärung follows the project's default; without one, its block is left out.
  const declarationForm = project.configuration?.altfgDefaultDeclarationForm ?? '';
  const loan = {
    ...blankScope('loan'),
    ...terms.display,
    ...offeringFields,
    loanNumber: BLANK_LINE,
    investorDeclarationForm: investorDeclarationFormLabel(declarationForm),
  };
  // Every Kredit value that prints a blank line is unknown: its Formularfeld is fillable and a Bedingung on it
  // prints every variant to tick.
  const blankLoanTags = scopeTags('loan').filter(
    (tag) => lookupMergePath(loan, tag.slice('loan.'.length)) === BLANK_LINE,
  );

  const data = withMergeScopes(
    new Date(),
    locale,
    config,
    {
      lender: lender ? formatLenderFields(lender, locale) : blankScope('lender'),
      loan,
      latestTransaction: { type: '', amount: '', date: '', dateLong: '', paymentType: '' },
      transactions: [],
      notes: [],
    },
    {
      lender: lender && configs ? rawLenderFields(lender, configs.lender) : {},
      loan: { ...terms.raw, ...rawLoanOfferingFields(offeringRecord), investorDeclarationForm: declarationForm },
      latestTransaction: { type: '', amount: null, date: null, paymentType: '' },
      transactions: [],
      notes: [],
    },
    { projectId, lenderEmail: lender?.email },
  );
  return withContractForm(data, {
    unknownFields: [...new Set([...terms.unknownFields, ...blankLoanTags, ...(lender ? [] : scopeTags('lender'))])],
    hints: terms.hints,
  });
}
