import { listInterestMethods } from '@/lib/projects/project-interest-method';

import { parseInterestMethodListArgs } from '../support/interest-method-args';

export const description = 'Print every InterestMethod value.';

export const help = `Print every InterestMethod value.

Usage:
  pnpm app interest-methods list [--env <path>]

Options:
  --env <path>   Env file used instead of .envs/interest-methods-list.env
  --help         Show this help
`;

export function parse(argv: string[]): Record<string, never> {
  return parseInterestMethodListArgs(argv);
}

export async function run(_options: Record<string, never>): Promise<void> {
  for (const method of listInterestMethods()) {
    console.info(method);
  }
}
