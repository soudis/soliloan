import {
  formatProjectInterestMethod,
  requireInterestMethod,
  setProjectInterestMethod,
} from '@/lib/projects/project-interest-method';

import { connectPrisma } from '../../support/database';
import { type InterestMethodSetArgs, parseInterestMethodSetArgs } from '../../support/interest-method-args';

export const description = "Set a project's interest method.";

export const help = `Set a project's interest method.

Interest is recalculated from the transactions, so changing the method changes
interest for every year that uses it. This writes the column directly and
does not create an audit entry.

Usage:
  pnpm app project interest-method set --slug <slug> <method> [--dry-run] [--loans] [--env <path>]

Options:
  --slug <slug>  Project slug (required)
  --dry-run      Print the change; do not write
  --loans        Also update Loan.altInterestMethod and LoanTemplate.altInterestMethod
                 where they equal the current project method
  --env <path>   Env file used instead of .envs/project-interest-method-set.env
  --help         Show this help
`;

export function parse(argv: string[]): InterestMethodSetArgs {
  return parseInterestMethodSetArgs(argv);
}

export async function run(options: InterestMethodSetArgs): Promise<void> {
  const method = requireInterestMethod(options.method);
  const prisma = await connectPrisma();
  try {
    const result = await setProjectInterestMethod(prisma, options.slug, method, {
      dryRun: options.dryRun,
      loans: options.loans,
    });
    console.info(formatProjectInterestMethod(result.project));
    console.info('');

    if (result.plan.alreadySet) {
      console.info(`Interest method is already ${method}.`);
      return;
    }

    console.info(`${result.plan.current} -> ${method}`);
    console.info(`${result.plan.followingLoans} loans follow the project method and will use ${method}.`);
    if (options.loans) {
      console.info(
        `${result.plan.matchingLoans} loans and ${result.plan.matchingTemplates} loan templates store ${result.plan.current} and will be set to ${method}.`,
      );
    } else if (result.plan.matchingLoans > 0 || result.plan.matchingTemplates > 0) {
      console.info(
        `${result.plan.matchingLoans} loans and ${result.plan.matchingTemplates} loan templates store ${result.plan.current} and stay unchanged. Pass --loans to update them.`,
      );
    }

    if (options.dryRun) {
      console.info('Dry run: no rows written.');
      return;
    }

    console.info('Updated.');
  } finally {
    await prisma.$disconnect();
  }
}
