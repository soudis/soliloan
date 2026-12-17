export type CommandListing = {
  segments: readonly string[];
  description: string;
};

export type PartitionedArgv = {
  envFile: string | null;
  help: boolean;
  positionals: string[];
  flags: string[];
};

const COMMAND_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `templates-export.ts` -> ['templates-export']; `templates/export.ts` -> ['templates', 'export']. */
export function commandSegmentsFromRelativePath(relativePath: string): string[] | null {
  const normalized = relativePath.split('\\').join('/');
  if (!normalized.endsWith('.ts') || normalized.endsWith('.d.ts') || normalized.endsWith('.test.ts')) return null;

  const parts = normalized.slice(0, -'.ts'.length).split('/');
  if (parts.some((part) => part.length === 0 || part === 'support' || part.startsWith('_'))) return null;
  if (parts.some((part) => !COMMAND_SEGMENT.test(part))) return null;
  return parts;
}

export function partitionAppArgv(argv: string[]): PartitionedArgv {
  let envFile: string | null = null;
  let help = false;
  const positionals: string[] = [];
  const flags: string[] = [];
  let seenFlag = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--env') {
      const value = argv[++i];
      if (!value || value.startsWith('-')) throw new Error('--env requires a path');
      envFile = value;
      continue;
    }
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (!seenFlag && !arg.startsWith('-')) {
      positionals.push(arg);
      continue;
    }
    seenFlag = true;
    flags.push(arg);
  }

  return { envFile, help, positionals, flags };
}

/** Longest command path that is a prefix of the leading positionals. */
export function matchCommandPath(
  commands: readonly (readonly string[])[],
  positionals: readonly string[],
): { segments: readonly string[]; rest: string[] } | null {
  let best: readonly string[] | null = null;

  for (const command of commands) {
    if (command.length === 0 || command.length > positionals.length) continue;
    const matches = command.every((segment, index) => segment === positionals[index]);
    if (!matches) continue;
    if (!best || command.length > best.length) best = command;
  }

  if (!best) return null;
  return { segments: best, rest: positionals.slice(best.length) };
}

export function formatUsage(commands: readonly CommandListing[]): string {
  const sorted = [...commands].sort((left, right) => left.segments.join(' ').localeCompare(right.segments.join(' ')));
  const width = sorted.reduce((longest, command) => Math.max(longest, command.segments.join(' ').length), 0);
  const listing =
    sorted.length > 0
      ? sorted.map((command) => `  ${command.segments.join(' ').padEnd(width)}  ${command.description}`).join('\n')
      : '  (none)';

  return `Run an app command.

Usage:
  pnpm app <command> [args...]
  pnpm app <command> --help

Commands:
${listing}

Env files:
  .env
  .envs/<command>.env    when that file exists
  --env <path>           use this file instead of .envs/<command>.env
`;
}
