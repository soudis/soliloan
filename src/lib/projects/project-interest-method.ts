import { InterestMethod, type PrismaClient } from '@prisma/client';

const INTEREST_METHODS = Object.values(InterestMethod);

export type MethodCount = {
  altInterestMethod: InterestMethod | null;
  _count: { _all: number };
};

export type ProjectInterest = {
  id: string;
  slug: string;
  configuration: {
    id: string;
    name: string;
    interestMethod: InterestMethod;
    altInterestMethods: InterestMethod[];
  };
  loans: MethodCount[];
  templates: MethodCount[];
};

export type InterestMethodChangePlan = {
  alreadySet: boolean;
  current: InterestMethod;
  method: InterestMethod;
  followingLoans: number;
  matchingLoans: number;
  matchingTemplates: number;
  updateStoredOverrides: boolean;
};

export function listInterestMethods(): InterestMethod[] {
  return [...INTEREST_METHODS];
}

export function requireInterestMethod(value: string): InterestMethod {
  if (!(INTEREST_METHODS as string[]).includes(value)) {
    throw new Error(`Unknown interest method: ${value}\n${INTEREST_METHODS.join('\n')}`);
  }
  return value as InterestMethod;
}

function countOf(rows: MethodCount[], method: InterestMethod | null): number {
  return rows.find((row) => row.altInterestMethod === method)?._count._all ?? 0;
}

export function planInterestMethodChange(
  project: ProjectInterest,
  method: InterestMethod,
  options: { loans: boolean },
): InterestMethodChangePlan {
  const current = project.configuration.interestMethod;
  return {
    alreadySet: current === method,
    current,
    method,
    followingLoans: countOf(project.loans, null),
    matchingLoans: countOf(project.loans, current),
    matchingTemplates: countOf(project.templates, current),
    updateStoredOverrides: options.loans,
  };
}

function formatOverrides(label: string, rows: MethodCount[]): string[] {
  const following = countOf(rows, null);
  const overrides = INTEREST_METHODS.flatMap((method) => {
    const count = countOf(rows, method);
    return count > 0 ? [`  ${count} ${method}`] : [];
  });

  return [
    `${label}:`,
    `  ${following} follow the project method`,
    ...(overrides.length === 0 ? ['  none override it'] : overrides),
  ];
}

export function formatProjectInterestMethod(project: ProjectInterest): string {
  const { configuration } = project;
  const alternatives =
    configuration.altInterestMethods.length > 0 ? configuration.altInterestMethods.join(', ') : '(none)';

  return [
    `Project: ${configuration.name} (${project.slug})`,
    `Id: ${project.id}`,
    `Interest method: ${configuration.interestMethod}`,
    `Alternative methods: ${alternatives}`,
    '',
    ...formatOverrides('Loans', project.loans),
    '',
    ...formatOverrides('Loan templates', project.templates),
  ].join('\n');
}

export async function loadProjectInterestMethod(db: PrismaClient, slug: string): Promise<ProjectInterest> {
  const project = await db.project.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      configuration: {
        select: {
          id: true,
          name: true,
          interestMethod: true,
          altInterestMethods: true,
        },
      },
    },
  });

  if (!project) {
    throw new Error(`Project not found: ${slug}`);
  }

  const [loans, templates] = await Promise.all([
    db.loan.groupBy({
      by: ['altInterestMethod'],
      where: { lender: { projectId: project.id } },
      _count: { _all: true },
    }),
    db.loanTemplate.groupBy({
      by: ['altInterestMethod'],
      where: { configurationId: project.configuration.id },
      _count: { _all: true },
    }),
  ]);

  return { ...project, loans, templates };
}

export async function setProjectInterestMethod(
  db: PrismaClient,
  slug: string,
  method: InterestMethod,
  options: { dryRun: boolean; loans: boolean },
): Promise<{ project: ProjectInterest; plan: InterestMethodChangePlan; updated: boolean }> {
  const project = await loadProjectInterestMethod(db, slug);
  const plan = planInterestMethodChange(project, method, options);

  if (plan.alreadySet || options.dryRun) {
    return { project, plan, updated: false };
  }

  await db.$transaction(async (tx) => {
    await tx.configuration.update({
      where: { id: project.configuration.id },
      data: { interestMethod: method },
    });

    if (!options.loans) return;

    await tx.loan.updateMany({
      where: { altInterestMethod: plan.current, lender: { projectId: project.id } },
      data: { altInterestMethod: method },
    });
    await tx.loanTemplate.updateMany({
      where: { configurationId: project.configuration.id, altInterestMethod: plan.current },
      data: { altInterestMethod: method },
    });
  });

  return { project, plan, updated: true };
}
