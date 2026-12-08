import 'dotenv/config';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  ContractStatus,
  Country,
  DashboardLayoutScope,
  DurationType,
  InterestMethod,
  Language,
  LenderType,
  Prisma,
  PrismaClient,
  Salutation,
  SavingsRateType,
  TemplateDataset,
  TerminationType,
} from '@prisma/client';
import { devAgentCredentials, isDevSeed } from '@/lib/seed/dev-seed';
import { designFingerprint } from '@/lib/templates/design-fingerprint';
import { loadSystemTemplateDesignFile, SYSTEM_TEMPLATE_DESIGNS_DIR } from '@/lib/templates/load-system-template-design';
import { hashPassword } from '@/lib/utils/password';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });
const GLOBAL_DASHBOARD_LAYOUT_FILE = path.join(process.cwd(), 'prisma', 'global-dashboard-layout.json');

const SYSTEM_TEMPLATES: Array<{
  systemKey: string;
  name: string;
  description: string;
  type: 'EMAIL' | 'DOCUMENT';
  dataset: TemplateDataset;
  /** DOCUMENT only: lenders with portal access can download from their loan dashboard when true. */
  isPublic?: boolean;
}> = [
  {
    systemKey: 'password-reset-email',
    name: 'Passwort zurücksetzen',
    description: 'E-Mail zum Zurücksetzen des Passworts',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.USER,
  },
  {
    systemKey: 'forum-unread-email',
    name: 'Foren-Zusammenfassung',
    description: 'E-Mail über ungelesene Forenthemen',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.USER,
  },
  {
    systemKey: 'manager-invite-email',
    name: 'Manager-Einladung',
    description: 'E-Mail-Einladung für Projektmanager',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.PROJECT,
  },
  {
    systemKey: 'lender-invite-email',
    name: 'Kreditgeber-Einladung',
    description: 'E-Mail-Einladung für Kreditgeber',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.LENDER,
  },
  {
    systemKey: 'account-request-email',
    name: 'Account-Anfrage',
    description:
      'E-Mail mit dem Link zum Passwort, wenn Kreditgeber*innen auf der Seite „Account anlegen“ einen Account anfordern',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.LENDER,
  },
  {
    systemKey: 'transaction-notification-email',
    name: 'Transaktionsbenachrichtigung',
    description: 'E-Mail-Benachrichtigung über neue Transaktionen an Kreditgeber',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.TRANSACTION,
  },
  {
    systemKey: 'yearly-account-notification',
    name: 'Jährliche Kontomitteilung',
    description: 'Jährliche Kontomitteilung für Kreditgeber',
    type: 'DOCUMENT' as const,
    dataset: TemplateDataset.LENDER_YEARLY,
    isPublic: true,
  },
  {
    systemKey: 'defaultEmail',
    name: 'Standardvorlage E-Mail',
    description: 'Ausgangsdesign für neue E-Mail-Vorlagen. Kann projektbezogen überschrieben werden.',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.LENDER,
  },
  {
    systemKey: 'defaultDocument',
    name: 'Standardvorlage Dokument',
    description: 'Ausgangsdesign für neue Dokumentvorlagen (bearbeitbar unter Admin)',
    type: 'DOCUMENT' as const,
    dataset: TemplateDataset.LENDER,
  },
  // AltFG templates: visible to projects only with AltFG on (ALTFG_SYSTEM_TEMPLATE_KEYS).
  {
    systemKey: 'information-package-email',
    name: 'Infopaket (AltFG)',
    description:
      'E-Mail, mit der das Infopaket einer Emission an Kreditgeber*innen geht, mit Risikohinweis und Rücktrittsbelehrung nach § 4 Abs 7 AltFG. Nur für Projekte mit AltFG. Vor der Verwendung von einer Anwältin oder einem Anwalt für Kapitalmarktrecht prüfen lassen.',
    type: 'EMAIL' as const,
    dataset: TemplateDataset.LOAN,
  },
  {
    systemKey: 'information-package-receipt',
    name: 'Empfangsbestätigung Infopaket (AltFG)',
    description:
      'Einseitige Empfangsbestätigung für die Infopaket-Version des Kredits, getrennt vom Kreditvertrag. Nur für Projekte mit AltFG. Vor der Verwendung von einer Anwältin oder einem Anwalt für Kapitalmarktrecht prüfen lassen.',
    type: 'DOCUMENT' as const,
    dataset: TemplateDataset.LOAN,
  },
  {
    systemKey: 'loan-contract-altfg',
    name: 'Kreditvertrag (AltFG)',
    description:
      'Kreditvertrag als qualifiziertes Nachrangdarlehen mit Emission, Verwendungszweck, Infopaket-Version und Rücktrittsbelehrungen nach AltFG und FAGG. Druckt die Empfangsbestätigung und die Anlegererklärung als gesondert zu unterschreibende Blöcke, wenn die AltFG-Einstellungen „Block im Kreditvertrag“ vorsehen. Nur für Projekte mit AltFG. Vor der Verwendung von einer Anwältin oder einem Anwalt für Kapitalmarktrecht prüfen lassen.',
    type: 'DOCUMENT' as const,
    dataset: TemplateDataset.LOAN,
  },
  {
    systemKey: 'investor-declaration-altfg',
    name: 'Anlegererklärung (AltFG)',
    description:
      'Anlegererklärung nach § 3a AltFG als eigenes Formular, für Kredite einer Verbraucher*in über 5.000 € in einer Emission innerhalb von zwölf Monaten. Nur für Projekte mit AltFG. Vor der Verwendung von einer Anwältin oder einem Anwalt für Kapitalmarktrecht prüfen lassen.',
    type: 'DOCUMENT' as const,
    dataset: TemplateDataset.LOAN,
  },
];

/**
 * Fingerprints (`designFingerprint`) of designs an earlier seed wrote. A global template that still has
 * one of them was never edited, so the seed replaces it with the current file. Edited ones stay as they are.
 */
const SUPERSEDED_DESIGN_FINGERPRINTS: Record<string, string[]> = {
  // #185: before the Kontonummer, the loan link and the Account request block (Puck, and the older Craft designs).
  'transaction-notification-email': [
    '3c2a10b7ac781a620ae25edbb2fe49417dba204f0812f311d6f720deb8610b05',
    'f8c0e559676e19b7ea4918ff2343eabbae2ea38d2db2d2d393ebcc48e7662c67',
    '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a',
    // The first #185 design, with an "Account anlegen" block that the login page now covers.
    '1becbbdf5fb15d28755630703e21f832d13dad208ef7dc4d45563b2b68671eb9',
  ],
  // #318: before the Verwendungszweck merge tag and the FAGG section as the last section (only ever on staging);
  // #323: before the Kündigungsfrist merge tag, the Zinseszinsen Bedingung and the new layout.
  // #324: before the Formularfelder; before the Laufzeit in the DURATION variant; before the
  // Empfangsbestätigung and Anlegererklärung blocks moved in (one dynamic Kreditvertrag).
  'loan-contract-altfg': [
    'fe9ced6e2adcb433c240fce237fa4631a9ddb6200a8eb9fe06de8094e2c380c1',
    '0e1330e773f1604c3f02493b9d76623e1d7541266f54ffa8e56b53dca9621458',
    '6d63e92d8fcdf424036d5834493654689ab2dd40b1858c3e8c53bd7e7295dfe3',
    '18325b0f5a459f7d8e15053339d465ad80ec7469b92c04cf3499b1d5851e9c88',
    'a09a8471f73c663c904f6848dd07a7d54457ec2585d0f4ab76fbd2ca1931c8b8',
  ],
  // #323: before the plain-language text and the address on several lines;
  // #324: before the Formularfelder and without the Kreditnummer.
  'information-package-receipt': [
    '9b079cab65c871196fb85e620247cae41d4ec89108126ad58f9bcba5fbc040df',
    'ceac93bc6bb7bc0caaec552e3c005d6be4c6377b5e829ecce6520bb6532b3ec9',
  ],
};

/** Global system templates the seed no longer writes; it deletes them. Projects keep their own copies. */
const RETIRED_SYSTEM_TEMPLATE_KEYS = ['loan-contract-altfg-with-blocks'];

async function seedSystemTemplates(adminUserId: string) {
  await mkdir(SYSTEM_TEMPLATE_DESIGNS_DIR, { recursive: true });

  for (const tpl of SYSTEM_TEMPLATES) {
    const loaded = await loadSystemTemplateDesignFile(tpl.systemKey);
    const { designJson, subjectOrFilename } = loaded ?? { designJson: {}, subjectOrFilename: null };

    // cannot use upsert because of the unique constraint on systemKey and projectId and prisma does not support unique on null values, while postgres does
    const exists = await prisma.communicationTemplate.findFirst({
      where: {
        systemKey: tpl.systemKey,
        projectId: null,
      },
    });
    if (!exists) {
      await prisma.communicationTemplate.create({
        data: {
          systemKey: tpl.systemKey,
          name: tpl.name,
          description: tpl.description,
          type: tpl.type,
          dataset: tpl.dataset,
          designJson,
          subjectOrFilename,
          isGlobal: true,
          isSystem: true,
          isPublic: tpl.type === 'DOCUMENT' && Boolean(tpl.isPublic),
          createdBy: { connect: { id: adminUserId } },
        },
      });
    } else if (SUPERSEDED_DESIGN_FINGERPRINTS[tpl.systemKey]?.includes(designFingerprint(exists.designJson))) {
      // Nobody edited this design since an earlier seed: bring it and its description to the current
      // file. The subject is edited on its own and not part of the fingerprint, so it stays as it is.
      await prisma.communicationTemplate.update({
        where: { id: exists.id },
        data: { designJson, description: tpl.description },
      });
    } else if (tpl.systemKey === 'forum-unread-email') {
      const current = JSON.stringify(exists.designJson ?? '');
      if (current.includes('digest.manageUrl') && !current.includes('forumDigestFooterButton')) {
        await prisma.communicationTemplate.update({
          where: { id: exists.id },
          data: { designJson, subjectOrFilename },
        });
      }
    }
  }
  await prisma.communicationTemplate.updateMany({
    where: { systemKey: 'yearly-account-notification', projectId: null },
    data: { isPublic: true },
  });
  // #324: the Kreditvertrag with blocks became the one dynamic Kreditvertrag (AltFG). Project copies stay.
  await prisma.communicationTemplate.deleteMany({
    where: { systemKey: { in: RETIRED_SYSTEM_TEMPLATE_KEYS }, projectId: null },
  });
  console.info(`Seeded ${SYSTEM_TEMPLATES.length} system templates`);
}

type LoadedGlobalDashboardLayoutFile = {
  layout: Prisma.InputJsonValue;
};

/**
 * Loads `prisma/global-dashboard-layout.json`.
 * Format from `scripts/export-global-dashboard-layout.ts`: `{ layout }`.
 */
async function loadGlobalDashboardLayout(): Promise<LoadedGlobalDashboardLayoutFile | null> {
  try {
    const fileContent = await readFile(GLOBAL_DASHBOARD_LAYOUT_FILE, 'utf8');
    const parsed: unknown = JSON.parse(fileContent);
    if (parsed && typeof parsed === 'object' && parsed !== null && 'layout' in parsed) {
      const o = parsed as { layout?: unknown };
      return {
        layout: (o.layout ?? { rows: [] }) as Prisma.InputJsonValue,
      };
    }
    return {
      layout: parsed as Prisma.InputJsonValue,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

async function seedGlobalDashboardLayout() {
  const loaded = await loadGlobalDashboardLayout();
  const rowId = crypto.randomUUID();
  const fallbackLayout = {
    rows: [{ id: rowId, widgets: [] }],
  } satisfies Prisma.InputJsonValue;

  // Idempotent + race-safe: the partial unique index on scope = GLOBAL_DEFAULT
  // guarantees at most one row, so we rely on the unique violation instead of a
  // non-atomic findFirst + create.
  try {
    await prisma.dashboardLayout.create({
      data: {
        scope: DashboardLayoutScope.GLOBAL_DEFAULT,
        layout: loaded?.layout ?? fallbackLayout,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      console.info('Global default dashboard layout already present, skipping');
      return;
    }
    throw error;
  }
  console.info(
    loaded
      ? 'Seeded global default dashboard layout from prisma/global-dashboard-layout.json'
      : 'Seeded global default dashboard layout (empty fallback)',
  );
}

const DEV_LENDER_AT_EMAIL = 'lender-at@dev.local';
const DEV_LENDER_DE_EMAIL = 'lender-de@dev.local';

async function getNextLenderNumber(projectId: string) {
  const result = await prisma.lender.aggregate({
    where: { projectId },
    _max: { lenderNumber: true },
  });
  return (result._max.lenderNumber ?? 0) + 1;
}

async function getNextLoanNumber(projectId: string) {
  const result = await prisma.loan.aggregate({
    where: { lender: { projectId } },
    _max: { loanNumber: true },
  });
  return (result._max.loanNumber ?? 0) + 1;
}

type DevLenderSeedData = {
  email: string;
  name: string;
  type: LenderType;
  salutation: Salutation;
  firstName: string;
  lastName: string;
  street: string;
  zip: string;
  place: string;
  country: Country;
  iban: string;
  bic: string;
};

async function createDevLender(projectId: string, data: DevLenderSeedData) {
  await prisma.user.upsert({
    where: { email: data.email },
    update: {},
    create: {
      email: data.email,
      name: data.name,
      language: Language.de,
    },
  });

  return prisma.lender.create({
    data: {
      lenderNumber: await getNextLenderNumber(projectId),
      projectId,
      type: data.type,
      salutation: data.salutation,
      firstName: data.firstName,
      lastName: data.lastName,
      street: data.street,
      zip: data.zip,
      place: data.place,
      country: data.country,
      email: data.email,
      iban: data.iban,
      bic: data.bic,
    },
  });
}

async function seedDevProjectData(adminUserId: string) {
  let project = await prisma.project.findFirst({
    where: { slug: 'dev-gmbh' },
  });

  if (!project) {
    project = await prisma.project.create({
      data: {
        slug: 'dev-gmbh',
        configuration: {
          create: {
            name: 'Development GmbH',
            interestMethod: InterestMethod.ACT_360_COMPOUND,
          },
        },
        managers: { connect: { id: adminUserId } },
      },
    });
    console.info('Dev project created');
  }

  const lenderAt =
    (await prisma.lender.findFirst({
      where: { projectId: project.id, email: DEV_LENDER_AT_EMAIL },
    })) ??
    (await createDevLender(project.id, {
      email: DEV_LENDER_AT_EMAIL,
      name: 'Anna Huber',
      type: LenderType.PERSON,
      salutation: Salutation.PERSONAL,
      firstName: 'Anna',
      lastName: 'Huber',
      street: 'Mariahilfer Straße 12',
      zip: '1060',
      place: 'Wien',
      country: Country.AT,
      iban: 'AT611904300234573201',
      bic: 'BKAUATWW',
    }));

  const lenderDe =
    (await prisma.lender.findFirst({
      where: { projectId: project.id, email: DEV_LENDER_DE_EMAIL },
    })) ??
    (await createDevLender(project.id, {
      email: DEV_LENDER_DE_EMAIL,
      name: 'Thomas Müller',
      type: LenderType.PERSON,
      salutation: Salutation.FORMAL,
      firstName: 'Thomas',
      lastName: 'Müller',
      street: 'Hauptstraße 5',
      zip: '80331',
      place: 'München',
      country: Country.DE,
      iban: 'DE89370400440532013000',
      bic: 'COBADEFFXXX',
    }));

  const existingNormalLoan = await prisma.loan.findFirst({
    where: { lenderId: lenderDe.id, isSavingsContract: false },
  });

  const normalLoan =
    existingNormalLoan ??
    (await prisma.loan.create({
      data: {
        loanNumber: await getNextLoanNumber(project.id),
        lenderId: lenderDe.id,
        signDate: new Date('2024-01-15'),
        terminationType: TerminationType.DURATION,
        duration: 5,
        durationType: DurationType.YEARS,
        amount: 50_000,
        interestRate: 3.5,
        contractStatus: ContractStatus.COMPLETED,
        isSavingsContract: false,
      },
    }));
  if (!existingNormalLoan) {
    console.info('Dev normal contract created');
  }

  const existingSavingsLoan = await prisma.loan.findFirst({
    where: { lenderId: lenderAt.id, isSavingsContract: true },
  });

  if (!existingSavingsLoan) {
    await prisma.loan.create({
      data: {
        loanNumber: await getNextLoanNumber(project.id),
        lenderId: lenderAt.id,
        signDate: new Date('2024-03-01'),
        terminationType: TerminationType.DURATION,
        duration: 10,
        durationType: DurationType.YEARS,
        amount: 60_000,
        interestRate: 2.0,
        contractStatus: ContractStatus.PENDING,
        isSavingsContract: true,
        savingsRateType: SavingsRateType.FIXED,
        savingsMonthlyAmount: 500,
        savingsDepositCount: 120,
        savingsFirstDepositDate: new Date('2024-04-01'),
      },
    });
    console.info('Dev savings contract created');
  }

  console.info('Dev lenders and contracts seeded');
  return { projectId: project.id, lender: lenderDe, loan: normalLoan };
}

async function seedDevAgent(projectId: string) {
  const { email, password } = devAgentCredentials(process.env);
  const passwordHashed = await hashPassword(password);
  // Reset password and lockout on every seed, so the agent can always log in with the .env values.
  await prisma.user.upsert({
    where: { email },
    update: {
      password: passwordHashed,
      isAdmin: true,
      emailVerified: new Date(),
      failedLoginAttempts: 0,
      lockedUntil: null,
      managerOf: { connect: { id: projectId } },
    },
    create: {
      email,
      emailVerified: new Date(),
      language: Language.de,
      name: 'Agent',
      password: passwordHashed,
      isAdmin: true,
      managerOf: { connect: { id: projectId } },
    },
  });
  console.info(`Dev agent user seeded: ${email}`);
}

type DevNoteAndFile = { loanId: string | null; noteText: string; fileName: string; fileText: string };

async function seedDevNotesAndFiles(createdById: string, lenderId: string, loanId: string) {
  const entries: DevNoteAndFile[] = [
    {
      loanId: null,
      noteText: '<p>Rückruf vereinbart: möchte über einen weiteren Kredit sprechen.</p>',
      fileName: 'kreditgeberin-ausweis.txt',
      fileText: 'Beispieldatei zur Kreditgeber*in (Dev-Seed).\n',
    },
    {
      loanId,
      noteText: '<p>Vertrag unterschrieben zurückerhalten.</p>',
      fileName: 'kreditvertrag.txt',
      fileText: 'Beispieldatei zum Kredit (Dev-Seed).\n',
    },
  ];

  for (const entry of entries) {
    const existingNote = await prisma.note.findFirst({ where: { lenderId, loanId: entry.loanId } });
    if (!existingNote) {
      await prisma.note.create({
        data: {
          text: entry.noteText,
          public: false,
          lenderId,
          loanId: entry.loanId,
          createdById,
          createdAt: new Date(),
        },
      });
    }

    const existingFile = await prisma.file.findFirst({ where: { lenderId, loanId: entry.loanId } });
    if (!existingFile) {
      await prisma.file.create({
        data: {
          name: entry.fileName,
          mimeType: 'text/plain',
          data: Buffer.from(entry.fileText, 'utf8'),
          public: false,
          lenderId,
          loanId: entry.loanId,
          createdById,
        },
      });
    }
  }
  console.info('Dev notes and files seeded');
}

async function seedDev(adminUserId: string) {
  const { projectId, lender, loan } = await seedDevProjectData(adminUserId);
  await seedDevAgent(projectId);
  await seedDevNotesAndFiles(adminUserId, lender.id, loan.id);
}

async function main() {
  await seedGlobalDashboardLayout();

  if (process.env.SOLILOAN_ADMIN_EMAIL && process.env.SOLILOAN_ADMIN_PASSWORD) {
    const passwordHashed = await hashPassword(process.env.SOLILOAN_ADMIN_PASSWORD);
    const user = await prisma.user.upsert({
      where: { email: process.env.SOLILOAN_ADMIN_EMAIL },
      update: {
        isAdmin: true,
      },
      create: {
        email: process.env.SOLILOAN_ADMIN_EMAIL,
        emailVerified: new Date(),
        language: (process.env.SOLILOAN_DEFAULT_LANGUAGE ?? Language.de) as Language,
        name: 'Admin',
        password: passwordHashed,
        isAdmin: true,
      },
    });
    console.info(`Admin user created: ${process.env.SOLILOAN_ADMIN_EMAIL}`);

    await seedSystemTemplates(user.id);

    if (isDevSeed(process.env)) {
      await seedDev(user.id);
    } else {
      console.info('Not a dev stack (ENVIRONMENT=dev, NODE_ENV not production): dev seed skipped');
    }
  }
}
main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
