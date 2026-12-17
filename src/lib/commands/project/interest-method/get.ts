import { formatProjectInterestMethod, loadProjectInterestMethod } from '@/lib/projects/project-interest-method';

import { connectPrisma } from '../../support/database';
import { type InterestMethodGetArgs, parseInterestMethodGetArgs } from '../../support/interest-method-args';

export const description = "Print a project's interest method.";

export const help = `Print a project's interest method.

Usage:
  pnpm app project interest-method get --slug <slug> [--env <path>]

Options:
  --slug <slug>  Project slug (required)
  --env <path>   Env file used instead of .envs/project-interest-method-get.env
  --help         Show this help
`;

export function parse(argv: string[]): InterestMethodGetArgs {
  return parseInterestMethodGetArgs(argv);
}

export async function run(options: InterestMethodGetArgs): Promise<void> {
  const prisma = await connectPrisma();
  try {
    console.info(formatProjectInterestMethod(await loadProjectInterestMethod(prisma, options.slug)));
  } finally {
    await prisma.$disconnect();
  }
}
