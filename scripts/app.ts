/**
 * Run an app command.
 *
 *   pnpm app
 *   pnpm app templates-export
 *   pnpm app templates export
 *   pnpm app project copy --slug <slug>
 *   pnpm app dev --env .envs/prod.env --port 3001
 *   pnpm app project-templates-export --slug <slug> --destination <dir>
 *
 * A file `src/lib/commands/templates-export.ts` is `pnpm app templates-export`.
 * A file `src/lib/commands/templates/export.ts` is `pnpm app templates export`.
 *
 * Env files:
 *   .env
 *   .envs/<command>.env    when --env is omitted and the file exists
 *   --env <path>           instead of .envs/<command>.env
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadAppEnv } from '@/lib/commands/app-env';
import { loadAppCommands } from '@/lib/commands/load-commands';
import { formatUsage, matchCommandPath, partitionAppArgv } from '@/lib/commands/registry';

const commandsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../src/lib/commands');

function sameSegments(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((segment, index) => segment === right[index]);
}

async function main() {
  const partitioned = partitionAppArgv(process.argv.slice(2));
  const commands = await loadAppCommands(commandsRoot);

  if (partitioned.positionals.length === 0) {
    console.info(formatUsage(commands));
    return;
  }

  const matched = matchCommandPath(
    commands.map((command) => command.segments),
    partitioned.positionals,
  );
  if (!matched) {
    throw new Error(`Unknown command: ${partitioned.positionals.join(' ')}`);
  }

  const command = commands.find((candidate) => sameSegments(candidate.segments, matched.segments));
  if (!command) {
    throw new Error(`Unknown command: ${partitioned.positionals.join(' ')}`);
  }

  if (partitioned.help) {
    console.info(command.help);
    return;
  }

  const options = command.parse([...matched.rest, ...partitioned.flags]);
  loadAppEnv(matched.segments.join('-'), partitioned.envFile);
  const exitCode = await command.run(options);
  if (typeof exitCode === 'number') {
    process.exit(exitCode);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
