export type InterestMethodGetArgs = {
  slug: string;
};

export type InterestMethodSetArgs = {
  slug: string;
  method: string;
  dryRun: boolean;
  loans: boolean;
};

export function parseInterestMethodListArgs(argv: string[]): Record<string, never> {
  if (argv.length > 0) throw new Error('list takes no arguments');
  return {};
}

export function parseInterestMethodGetArgs(argv: string[]): InterestMethodGetArgs {
  let slug: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--slug') {
      const value = argv[++i];
      if (!value || value.startsWith('-')) throw new Error('--slug requires a value');
      slug = value;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!slug) throw new Error('--slug is required');
  return { slug };
}

export function parseInterestMethodSetArgs(argv: string[]): InterestMethodSetArgs {
  let slug: string | null = null;
  let method: string | null = null;
  let dryRun = false;
  let loans = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--slug') {
      const value = argv[++i];
      if (!value || value.startsWith('-')) throw new Error('--slug requires a value');
      slug = value;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--loans') {
      loans = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown argument: ${arg}`);
    } else if (method === null) {
      method = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  if (!slug) throw new Error('--slug is required');
  if (!method) throw new Error('method is required');
  return { slug, method, dryRun, loans };
}
