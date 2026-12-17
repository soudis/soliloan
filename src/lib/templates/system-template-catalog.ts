import { TemplateDataset, type TemplateType } from '@prisma/client';

export type SystemTemplateCatalogEntry = {
  systemKey: string;
  name: string;
  description: string;
  type: TemplateType;
  dataset: TemplateDataset;
  /** DOCUMENT only: lenders with portal access can download from their loan dashboard when true. */
  isPublic?: boolean;
};

/**
 * Global system templates the seed creates. `pnpm app templates-import` refuses a file whose systemKey
 * is not in this list, because the file has no name, type or dataset.
 */
export const SYSTEM_TEMPLATE_CATALOG: readonly SystemTemplateCatalogEntry[] = [
  {
    systemKey: 'password-reset-email',
    name: 'Passwort zurücksetzen',
    description: 'E-Mail zum Zurücksetzen des Passworts',
    type: 'EMAIL',
    dataset: TemplateDataset.USER,
  },
  {
    systemKey: 'forum-unread-email',
    name: 'Foren-Zusammenfassung',
    description: 'E-Mail über ungelesene Forenthemen',
    type: 'EMAIL',
    dataset: TemplateDataset.USER,
  },
  {
    systemKey: 'manager-invite-email',
    name: 'Manager-Einladung',
    description: 'E-Mail-Einladung für Projektmanager',
    type: 'EMAIL',
    dataset: TemplateDataset.PROJECT,
  },
  {
    systemKey: 'lender-invite-email',
    name: 'Kreditgeber-Einladung',
    description: 'E-Mail-Einladung für Kreditgeber',
    type: 'EMAIL',
    dataset: TemplateDataset.LENDER,
  },
  {
    systemKey: 'account-request-email',
    name: 'Account-Anfrage',
    description:
      'E-Mail mit dem Link zum Passwort, wenn Kreditgeber*innen auf der Seite „Account anlegen“ einen Account anfordern',
    type: 'EMAIL',
    dataset: TemplateDataset.LENDER,
  },
  {
    systemKey: 'transaction-notification-email',
    name: 'Transaktionsbenachrichtigung',
    description: 'E-Mail-Benachrichtigung über neue Transaktionen an Kreditgeber',
    type: 'EMAIL',
    dataset: TemplateDataset.TRANSACTION,
  },
  {
    systemKey: 'yearly-account-notification',
    name: 'Jährliche Kontomitteilung',
    description: 'Jährliche Kontomitteilung für Kreditgeber',
    type: 'DOCUMENT',
    dataset: TemplateDataset.LENDER_YEARLY,
    isPublic: true,
  },
  {
    systemKey: 'defaultEmail',
    name: 'Standardvorlage E-Mail',
    description: 'Ausgangsdesign für neue E-Mail-Vorlagen. Kann projektbezogen überschrieben werden.',
    type: 'EMAIL',
    dataset: TemplateDataset.LENDER,
  },
  {
    systemKey: 'defaultDocument',
    name: 'Standardvorlage Dokument',
    description: 'Ausgangsdesign für neue Dokumentvorlagen (bearbeitbar unter Admin)',
    type: 'DOCUMENT',
    dataset: TemplateDataset.LENDER,
  },
];

export function systemTemplateCatalogEntry(systemKey: string): SystemTemplateCatalogEntry | null {
  return SYSTEM_TEMPLATE_CATALOG.find((entry) => entry.systemKey === systemKey) ?? null;
}
