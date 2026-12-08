import type { LimitationType } from '@prisma/client';

export type NotificationInvestmentType = {
  id: string;
  limitationType: LimitationType;
  name: string | null;
};

/** Counts behind the AltFG Benachrichtigungen; null when the project has AltFG-Compliance off. */
export type AltfgNotificationFacts = {
  /** Limits at or above 90 % (€2M, €5M, and €250k while an Emission without Infopaket is open) */
  limitIssues: number;
  loansWithoutOffering: number;
  outsidePeriod: number;
  /** Kredite with a missing, late or outdated Zustellnachweis */
  proofIssues: number;
  /** Kredite of Verbraucher*innen above €5,000 per Emission without Anlegererklärung */
  declarationIssues: number;
};

export type NotificationExtras = {
  /** Rows still sitting in the project's current bank-import batch. */
  importBatchRowCount: number;
  investmentTypes: NotificationInvestmentType[];
  altfg: AltfgNotificationFacts | null;
};

export const EMPTY_NOTIFICATION_EXTRAS: NotificationExtras = {
  importBatchRowCount: 0,
  investmentTypes: [],
  altfg: null,
};
